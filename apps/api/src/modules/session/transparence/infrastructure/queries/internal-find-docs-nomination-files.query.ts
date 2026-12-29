import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { findOrdreDuJourNominationFilesRawQuery } from '../../../../../generated/prisma/sql';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { Db } from '../../../../framework/database';
import {
  CIVILITIES,
  magistratDocumentName,
  magistratFullName,
} from '../../../../magistrat/domain/magistrat-name';
import { GenderEnum } from '../../../../shared/gender.enum';
import { GradeEnum } from '../../../../shared/grade.enum';
import { NominationFileOutcome } from '../../../../shared/nomination-file-outcome.enum';
import { byProtocolOrder } from '../../../../shared/protocol-order';
import { AffectationVersionFinder } from '../finders/affectation-version.finder';
import { buildMembreName, buildPosition, buildMembreDeporteName } from '../helpers/magistrat.helper';

@Injectable()
export class InternalFindDocsNominationFilesQuery {
  constructor(
    private readonly db: Db,
    private readonly version: AffectationVersionFinder,
  ) {}

  @Transactional()
  async handle(query: {
    ids?: readonly string[];
    sessionId: string;
  }): Promise<InternalFoundOrdreDuJourNominationFiles> {
    if (query.ids) assertPgParams(query.ids);

    // the ordre du jour prints the published rapporteurs only: before any publication, it prints none
    const maybeVersion = await this.version.lastPublished({
      sessionId: query.sessionId,
    });

    const rows = await this.db.tx.$queryRawTyped(
      findOrdreDuJourNominationFilesRawQuery(
        query.sessionId,
        maybeVersion.optionalId ?? null,
        (query.ids as string[] | null) ?? null,
      ),
    );

    const items = await z.array(SqlNominationFilesSchema).parseAsync(rows);
    const identified = new Set(items.map(({ id }) => id));
    const sessionFiles = await this.db.tx.dossierDeNomination.findMany({
      select: { id: true } satisfies Prisma.DossierDeNominationSelect,
      where: {
        sessionId: query.sessionId,
        ...(query.ids ? { id: { in: [...query.ids] } } : {}),
      },
    });

    return {
      items,
      unidentifiedIds: sessionFiles.flatMap(({ id }) => (identified.has(id) ? [] : [id])),
    };
  }
}

const SqlJuridictionSchema = z.object({
  id: z.string().trim().nonempty(),
  label: z.string().nonempty(),
});

const SqlFunctionSchema = z.object({
  addition: z.string().nullable(),
  id: z.string().trim().nonempty(),
  label: z.string().trim().nonempty(),
  labelOneFemale: z.string().nullable(),
  labelOneMale: z.string().nullable(),
});

const SqlNominationFilesSchema = z
  .object({
    id: z.uuid(),
    magistrat: z.object({
      civility: z.enum(CIVILITIES),
      externalId: z.number().int().gt(0),
      firstName: z.string().trim().nonempty(),
      id: z.string().nonempty(),
      lastName: z.string().trim().nonempty(),
      marriedName: z.string().trim().nullable(),
      position: z.object({
        administrativePositionId: z.string().trim().nullable(),
        arrondissement: SqlJuridictionSchema.nullable(),
        function: SqlFunctionSchema.nullable(),
        grade: z.enum(GradeEnum),
        juridiction: SqlJuridictionSchema,
      }),
      usedName: z.string().trim().nullable(),
    }),
    number: z.number().int(),
    outcome: z.enum(NominationFileOutcome.enum).nullable(),
    outcomeComment: z.string().trim().nullable(),
    rapporteurs: z.preprocess(
      (x) => x ?? [],
      z.array(
        z.object({
          firstName: z.string().trim().nonempty(),
          gender: z.enum(GenderEnum),
          id: z.uuid(),
          lastName: z.string().trim().nonempty(),
        }),
      ),
    ),
    membresDeportes: z.preprocess(
      (x) => x ?? [],
      z.array(
        z.object({
          firstName: z.string().trim().nonempty(),
          gender: z.enum(GenderEnum),
          id: z.uuid(),
          lastName: z.string().trim().nonempty(),
          sort: z.number().int(),
          titreDeDeport: z.string().nullable(),
        }),
      ),
    ),
    targetPosition: z.object({
      arrondissement: SqlJuridictionSchema.nullable(),
      function: SqlFunctionSchema,
      grade: z.enum(GradeEnum),
      juridiction: SqlJuridictionSchema,
    }),
  })
  .transform((item) => {
    const currentPosition = buildPosition({
      civility: item.magistrat.civility,
      position: item.magistrat.position,
    });

    const targetedPosition = buildPosition({
      civility: item.magistrat.civility,
      position: item.targetPosition,
    });

    const nominationFileOutcome =
      item.outcome === null
        ? null
        : NominationFileOutcome.from({
            comment: item.outcomeComment,
            outcome: item.outcome,
          });

    const rapporteurs = item.rapporteurs.map((u) => ({
      firstName: u.firstName,
      fullTitledName: buildMembreName({
        firstName: u.firstName,
        gender: u.gender,
        lastName: u.lastName,
      }),
      gender: u.gender,
      id: u.id,
      lastName: u.lastName,
    }));

    const membresDeportes = item.membresDeportes
      .sort(byProtocolOrder)
      .map((u) => ({ fullTitledName: buildMembreDeporteName(u), id: u.id }));

    return {
      id: item.id,
      magistrat: {
        externalId: item.magistrat.externalId,
        fullName: magistratFullName(item.magistrat),
        id: item.magistrat.id,
        name: magistratDocumentName(item.magistrat),
        position: {
          functionId: item.magistrat.position.function?.id ?? null,
          grade: item.magistrat.position.grade,
          juridictionId: item.magistrat.position.juridiction?.id ?? null,
          label: currentPosition,
        },
      },
      membresDeportes,
      number: item.number,
      outcome: nominationFileOutcome
        ? {
            comment: nominationFileOutcome.comment,
            value: nominationFileOutcome.outcome,
          }
        : null,
      rapporteurs,
      targetPosition: {
        functionId: item.targetPosition.function?.id ?? null,
        grade: item.targetPosition.grade,
        juridictionId: item.targetPosition.juridiction?.id ?? null,
        label: targetedPosition,
      },
    };
  });

export class InternalFoundOrdreDuJourNominationFiles extends createZodDto(
  z.object({
    items: z.array(
      z.looseObject({
        id: z.string(),
        number: z.number(),

        magistrat: z.object({
          id: z.string(),
          externalId: z.number().int().gt(0),
          /** the full name, shown on screen */
          fullName: z.string(),
          /** the name printed in the session documents */
          name: z.string(),
          position: z.object({
            label: z.string().nullable(),
            grade: z.enum(GradeEnum),
            functionId: z.string().nullable(),
            juridictionId: z.string().nullable(),
          }),
        }),

        targetPosition: z.object({
          label: z.string().nullable(),
          grade: z.enum(GradeEnum),
          functionId: z.string().nullable(),
          juridictionId: z.string().nullable(),
        }),

        rapporteurs: z.array(
          z.object({
            id: z.string(),
            gender: z.enum(GenderEnum),
            firstName: z.string().trim().nonempty(),
            lastName: z.string().trim().nonempty(),
            fullTitledName: z.string().trim().nonempty(),
          }),
        ),
        membresDeportes: z.array(z.object({ id: z.string(), fullTitledName: z.string().trim().nonempty() })),
        outcome: z
          .object({
            value: z.enum(NominationFileOutcome.enum),
            comment: z.string().nullable(),
          })
          .nullable(),
      }),
    ),

    unidentifiedIds: z.array(z.uuid()),
  }),
) {}
