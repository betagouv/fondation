import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { lastNameFirst } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { Spreadsheet } from '../../../../framework/files';
import { proposedMagistratName } from '../../../../magistrat/domain/magistrat-name';
import {
  formationLabel,
  prismaFormationEnumToFormationEnum,
} from '../../../../shared/mappers/formation.mapper';
import { sessionExportContext } from '../../domain/session-label';
import { AffectationVersionFinder } from '../finders/affectation-version.finder';

@Injectable()
export class ListMissingEvaluationsAsExcelQuery {
  constructor(
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(query: { sessionId: string }): Promise<StreamableFile> {
    const session = await this.db.withTransaction(async () => {
      const version = await this.versions.last({ sessionId: query.sessionId });

      return this.db.tx.session.findUnique({
        where: { id: query.sessionId, deletedAt: null },
        select: {
          date: true,
          formation: true,
          name: true,
          propositions: {
            where: { missingEvaluation: true },
            orderBy: { number: 'asc' },
            select: {
              detectedMagistrat: { select: { firstName: true, lastName: true, marriedName: true } },
              name: true,
              number: true,
              grade: true,
              currentPoste: true,
              targetedGrade: true,
              targetedPoste: true,
              missingEvaluationComment: true,

              rapporteurIds: {
                where: { versionId: version.optionalId },
                select: { user: { select: { firstName: true, lastName: true } } },
              },
            },
          },
        } satisfies Prisma.SessionSelect,
      });
    });

    if (!session) {
      throw new NotFoundException();
    }

    return this.spreadsheet.toFile({
      fileName: ['evaluations manquantes', session.name, formationLabel(session.formation)],
      sheets: [
        Spreadsheet.sheet({
          columns: [
            { label: 'N°', type: 'number', valueOf: (proposition) => proposition.number, width: 6 },
            {
              label: 'Magistrat',
              required: true,
              type: 'longText',
              valueOf: (proposition) => proposedMagistratName(proposition),
              width: 25,
            },
            { label: 'Grade actuel', type: 'text', valueOf: (proposition) => proposition.grade, width: 8 },
            {
              label: 'Poste actuel',
              type: 'longText',
              valueOf: (proposition) => proposition.currentPoste,
              width: 35,
            },
            {
              label: 'Grade cible',
              type: 'text',
              valueOf: (proposition) => proposition.targetedGrade,
              width: 8,
            },
            {
              label: 'Poste cible',
              type: 'longText',
              valueOf: (proposition) => proposition.targetedPoste,
              width: 35,
            },
            {
              label: 'Rapporteurs',
              type: 'longText',
              valueOf: (proposition) => proposition.rapporteurIds.map(({ user }) => lastNameFirst(user)),
              width: 30,
            },
            {
              label: 'Commentaire',
              type: 'longText',
              valueOf: (proposition) => proposition.missingEvaluationComment,
              width: 35,
            },
          ],
          count: { one: 'dossier', other: 'dossiers' },
          emptyText: 'Aucune évaluation manquante dans cette session',
          name: 'Évaluations manquantes',
          rows: session.propositions,
          title: {
            context: sessionExportContext({
              date: DateOnly.fromUtcDate(session.date),
              formation: prismaFormationEnumToFormationEnum(session.formation),
              name: session.name,
            }),
            subject: 'Évaluations manquantes',
          },
        }),
      ],
    });
  }
}
