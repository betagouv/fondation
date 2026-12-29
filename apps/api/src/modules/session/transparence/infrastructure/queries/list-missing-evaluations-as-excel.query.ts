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
          dossierDeNominations: {
            where: { missingEvaluation: true },
            orderBy: { number: 'asc' },
            select: {
              detectedMagistrat: { select: { firstName: true, lastName: true, marriedName: true } },
              name: true,
              number: true,
              grade: true,
              currentPosition: true,
              targetedGrade: true,
              targetedPosition: true,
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
            { label: 'N°', type: 'number', valueOf: (nf) => nf.number, width: 6 },
            {
              label: 'Magistrat',
              required: true,
              type: 'longText',
              valueOf: (nf) => proposedMagistratName(nf),
              width: 25,
            },
            { label: 'Grade actuel', type: 'text', valueOf: (nf) => nf.grade, width: 8 },
            { label: 'Poste actuel', type: 'longText', valueOf: (nf) => nf.currentPosition, width: 35 },
            { label: 'Grade cible', type: 'text', valueOf: (nf) => nf.targetedGrade, width: 8 },
            { label: 'Poste cible', type: 'longText', valueOf: (nf) => nf.targetedPosition, width: 35 },
            {
              label: 'Rapporteurs',
              type: 'longText',
              valueOf: (nf) => nf.rapporteurIds.map(({ user }) => lastNameFirst(user)),
              width: 30,
            },
            {
              label: 'Commentaire',
              type: 'longText',
              valueOf: (nf) => nf.missingEvaluationComment,
              width: 35,
            },
          ],
          count: { one: 'dossier', other: 'dossiers' },
          emptyText: 'Aucune évaluation manquante dans cette session',
          name: 'Évaluations manquantes',
          rows: session.dossierDeNominations,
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
