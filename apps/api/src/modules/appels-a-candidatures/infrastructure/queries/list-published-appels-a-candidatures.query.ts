import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { COUR_DE_CASSATION_FONCTIONS } from '../../../shared/cour-de-cassation-fonction.enum';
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
import { HEAD_FONCTIONS } from '../../domain/appel-a-candidatures-postes';
import { COUR_DE_CASSATION_CHAMBRES } from '../../domain/cour-de-cassation-chambre';
import { PUBLISHED_DOCUMENT_TYPES, publishedDocumentsOf } from '../../domain/published-documents';
import { targetedPostesOf } from '../../domain/targeted-postes';
import { appelACandidaturesTypeSchema } from '../appel-a-candidatures.dto';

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
  async handle(): Promise<ListedPublishedAppelsACandidaturesDto> {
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
        const { juridictions, postes } = targetedPostesOf(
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
            url: `/api/public/v1/appels-a-candidatures/${appel.id}/documents/${document.id}`,
          })),
          id: appel.id,
          period: appelACandidaturesPeriodOf(periodOf(appel, today)),
          publishedOn: dayOf(appel.publishedOn!.toDate()),
          target: { juridictions, label: targetLabelOf(appel), postes },
          type: appelACandidaturesTypeOf(appel.type),
          // every appel is journaled from its creation
          updatedAt: updatedAt!.toISOString(),
        };
      }),
    };
  }
}

export class ListedPublishedAppelsACandidaturesDto extends createZodDto(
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
                'the appel itself (`APPEL`), the version its signataire signed, then its annexes in the order Fondation ' +
                'lists them. Fondation never gives an unsigned version of the appel, and once the appel is published it ' +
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
          publishedOn: z.iso.date().meta({ description: 'the day the appel opened (in Paris)' }),
          target: z.object({
            juridictions: z
              .array(
                z.object({
                  adaptsLignesDirectricesDeGestion: z.boolean().meta({
                    description:
                      'whether the appel waives, for this juridiction, the time on the current poste the lignes directrices de gestion ask',
                  }),
                  fonction: z
                    .object({ id: z.enum(HEAD_FONCTIONS), label: z.string() })
                    .meta({ description: 'the head of the juridiction, the poste a candidate applies to' }),
                  id: z.string(),
                  label: z.string(),
                }),
              )
              .meta({
                description:
                  'the juridictions whose head the appel targets: every open juridiction of the types a `GENERAL` appel picks (cours ' +
                  "d'appel, tribunaux judiciaires or both), " +
                  'the juridictions picked for a `SPECIFIC` one, none for a `CCASS` one. Their ids are the codes of the juridictions in ' +
                  'LOLFI',
              }),
            label: z.string().meta({ description: 'what the appel targets, ready to show' }),
            postes: z
              .array(
                z.object({
                  adaptsLignesDirectricesDeGestion: z.boolean().meta({
                    description:
                      'whether the appel waives for this poste the time on the current poste the lignes directrices de gestion ask',
                  }),
                  chambre: z
                    .object({ id: z.enum(COUR_DE_CASSATION_CHAMBRES), label: z.string() })
                    .nullable()
                    .meta({
                      description: 'the chambre a président de chambre heads (null for another fonction)',
                    }),
                  fonction: z.object({ id: z.enum(COUR_DE_CASSATION_FONCTIONS), label: z.string() }),
                  id: z.uuid().meta({
                    description:
                      'the poste a candidate applies to: it keeps its `id` while its fonction, its chambre and its ' +
                      'profiling stay the same',
                  }),
                  label: z
                    .string()
                    .meta({ description: 'the poste as the candidates read it and ready to show' }),
                  precision: z.string().nullable().meta({
                    description:
                      'the duties of a profiled poste as its document prints them (null for another poste)',
                  }),
                }),
              )
              .meta({
                description:
                  'the postes of the Cour de cassation a `CCASS` appel targets (none for another appel). A fonction may ' +
                  'have several postes: one per chambre for a président de chambre or a profiled poste beside the others',
              }),
          }),
          type: appelACandidaturesTypeSchema,
          updatedAt: z.iso.datetime().meta({
            description:
              'changes on each change of the appel, its documents included, but not when its `period` turns `PAST`. ' +
              'It also changes when Fondation changes an attachment it keeps for itself, which the list does not give',
          }),
        }),
      )
      .meta({ description: 'the latest publication first' }),
  }),
) {}
