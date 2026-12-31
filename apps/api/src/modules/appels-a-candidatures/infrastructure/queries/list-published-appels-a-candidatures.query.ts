import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import {
  HEADED_BY_CSM_JURIDICTION_TYPE_IDS,
  isOpenJuridictionHeadedByCsm,
} from '../../../shared/juridiction';
import { appelACandidaturesTypeOf, targetLabelOf } from '../../domain/appel-a-candidatures';
import {
  APPEL_A_CANDIDATURES_PERIODS,
  appelACandidaturesPeriodOf,
  isVisibleToCandidates,
  periodOf,
} from '../../domain/appel-a-candidatures-period';
import { PUBLISHED_DOCUMENT_TYPES, publishedDocumentsOf } from '../../domain/published-documents';
import { targetedPostesOf } from '../../domain/targeted-postes';
import { appelACandidaturesTypeSchema } from '../appel-a-candidatures.dto';
import {
  PUBLIC_CHAMBERS,
  PUBLIC_FUNCTIONS,
  PUBLIC_POSITIONS,
  publicChamberOf,
  publicFunctionOf,
  publicPositionOf,
} from '../public-contract';

import { APPEL_SELECT, appelOf } from './appel-a-candidatures-item';

/** the day of a date column, which Prisma gives at midnight UTC */
function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class ListPublishedAppelsACandidaturesQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole: a few dozen appels a year, and the site needs them all to see one leave the list */
  @Transactional()
  async handle(): Promise<ListedPublishedCallsForApplicationsDto> {
    const now = this.clock.now();
    const today = DateOnly.fromInstantInParis(now);
    const rows = await this.db.tx.appelACandidatures.findMany({
      orderBy: [{ publishedOn: 'desc' }, { id: 'asc' }],
      select: {
        ...APPEL_SELECT,
        attachments: {
          // as Fondation lists them: files added together share the same time, their name orders them
          orderBy: [{ file: { createdAt: 'asc' } }, { file: { name: 'asc' } }, { fileId: 'asc' }],
          select: { file: { select: { createdAt: true, id: true, name: true } }, type: true },
        },
      } satisfies Prisma.AppelACandidaturesSelect,
    });
    const appels = rows
      .map((row) => ({ ...appelOf(row), documents: publishedDocumentsOf(row) }))
      .filter((appel) => isVisibleToCandidates(appel, today));
    const openJuridictions = appels.some(({ type }) => type === 'GENERAL')
      ? (
          await this.db.tx.juridiction.findMany({
            select: {
              codejur: true,
              dateSuppression: true,
              libelle: true,
              typeJur: true,
              ville_jur: true,
            } satisfies Prisma.JuridictionSelect,
            where: { typeJur: { in: [...HEADED_BY_CSM_JURIDICTION_TYPE_IDS] } },
          })
        ).filter((juridiction) => isOpenJuridictionHeadedByCsm(juridiction, now))
      : [];
    const lastChanges = await this.db.tx.appelACandidaturesChange.groupBy({
      _max: { at: true },
      by: ['appelId'],
      where: { appelId: { in: appels.map(({ id }) => id) } },
    });

    return {
      items: appels.map((appel) => {
        const postes = targetedPostesOf(
          { ...appel, targetJuridictions: appel.juridictions },
          openJuridictions,
        );
        const updatedAt = lastChanges.find(({ appelId }) => appelId === appel.id)?._max.at;
        return {
          deadline: appel.deadline ? dayOf(appel.deadline.toDate()) : null,
          documents: appel.documents.map((document) => ({
            id: document.id,
            name: document.name,
            type: document.type,
            // a file never changes: a replaced one comes back under a new id
            updatedAt: document.createdAt.toISOString(),
            url: `/api/public/v1/calls-for-applications/${appel.id}/documents/${document.id}`,
          })),
          id: appel.id,
          period: appelACandidaturesPeriodOf(periodOf(appel, today)),
          publishedOn: dayOf(appel.publishedOn!.toDate()),
          target: {
            courts: postes.juridictions.map(({ adaptsLignesDirectricesDeGestion, fonction, ...court }) => ({
              ...court,
              adaptsGuidelines: adaptsLignesDirectricesDeGestion,
              function: publicFunctionOf(fonction),
            })),
            label: targetLabelOf(appel),
            positions: postes.postes.map(
              ({ adaptsLignesDirectricesDeGestion, chambre, fonction, ...poste }) => ({
                ...poste,
                adaptsGuidelines: adaptsLignesDirectricesDeGestion,
                chamber: chambre && publicChamberOf(chambre),
                position: publicPositionOf(fonction),
              }),
            ),
          },
          type: appelACandidaturesTypeOf(appel.type),
          // every appel is journaled from its creation
          updatedAt: updatedAt!.toISOString(),
        };
      }),
    };
  }
}

export class ListedPublishedCallsForApplicationsDto extends createZodDto(
  z.object({
    items: z
      .array(
        z.object({
          deadline: z.iso
            .date()
            .nullable()
            .meta({ description: 'the last day to apply (in Paris), included' }),
          documents: z
            .array(
              z.object({
                id: z.uuid().meta({
                  description:
                    'the id of the file: a replaced file comes back under a new `id`, the old one answers 404',
                }),
                name: z.string(),
                type: z.object({ id: z.enum(PUBLISHED_DOCUMENT_TYPES), label: z.string() }),
                updatedAt: z.iso.datetime().meta({
                  description: 'changes when the file changes: the site downloads it again only then',
                }),
                url: z.string().meta({ description: 'the route that downloads it' }),
              }),
            )
            .meta({
              description:
                'the call itself (`CALL`), the version its signatory signed, then its annexes in the order Fondation ' +
                'lists them. Fondation never gives an unsigned version of the call, and once the call is published it ' +
                'replaces its signed version but never removes it. Every document is a PDF. A ' +
                'renamed document keeps its `id` and its `updatedAt`, under its new `name`',
            }),
          id: z.uuid(),
          period: z.object({ id: z.enum(APPEL_A_CANDIDATURES_PERIODS), label: z.string() }).meta({
            description:
              '- `ONGOING`: until the deadline, included\n' +
              '- `PAST`: after it\n\n' +
              'It turns `PAST` the day after the deadline without `updatedAt` moving: the site reads it on each call',
          }),
          publishedOn: z.iso.date().meta({ description: 'the day the call opened (in Paris)' }),
          target: z.object({
            // the name of the contract with the CSM website
            courts: z
              .array(
                z.object({
                  adaptsGuidelines: z.boolean().meta({
                    description:
                      'whether the call waives, for this court, the time on the current post the management guidelines ask',
                  }),
                  function: z
                    .object({ id: z.enum(PUBLIC_FUNCTIONS), label: z.string() })
                    .meta({ description: 'the head of the court, the post a candidate applies to' }),
                  id: z.string(),
                  label: z.string(),
                }),
              )
              .meta({
                description:
                  'the courts whose head the call targets: every open court of the types a `GENERAL` call picks (cours ' +
                  "d'appel, tribunaux judiciaires or both), " +
                  'the courts picked for a `SPECIFIC` one, none for a `CCASS` one. Their ids are the codes of the courts in ' +
                  'LOLFI',
              }),
            label: z.string().meta({ description: 'what the call targets, ready to show' }),
            positions: z
              .array(
                z.object({
                  adaptsGuidelines: z.boolean().meta({
                    description:
                      'whether the call waives for this post the time on the current post the management guidelines ask',
                  }),
                  chamber: z
                    .object({ id: z.enum(PUBLIC_CHAMBERS), label: z.string() })
                    .nullable()
                    .meta({
                      description: 'the chamber a chamber president heads (null for another position)',
                    }),
                  id: z.uuid().meta({
                    description:
                      'the post a candidate applies to: it keeps its `id` while its position, its chamber and its ' +
                      'profiling stay the same',
                  }),
                  label: z
                    .string()
                    .meta({ description: 'the post as the candidates read it and ready to show' }),
                  position: z.object({ id: z.enum(PUBLIC_POSITIONS), label: z.string() }),
                  precision: z.string().nullable().meta({
                    description:
                      'the duties of a profiled post as its document prints them (null for another post)',
                  }),
                }),
              )
              .meta({
                description:
                  'the posts of the Cour de cassation a `CCASS` call targets (none for another call). A position may ' +
                  'have several posts: one per chamber for a chamber president or a profiled post beside the others',
              }),
          }),
          type: appelACandidaturesTypeSchema,
          updatedAt: z.iso.datetime().meta({
            description:
              'changes on each change of the call, its documents included, but not when its `period` turns `PAST`. ' +
              'It also changes when Fondation changes an attachment it keeps for itself, which the list does not give',
          }),
        }),
      )
      .meta({ description: 'the latest publication first' }),
  }),
) {}
