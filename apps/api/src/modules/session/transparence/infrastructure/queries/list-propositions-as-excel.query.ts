import { forwardRef, Inject, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { capitalize } from '../../../../../utils/capitalize';
import { DateOnly } from '../../../../../utils/date-only';
import { lastNameFirst } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { Spreadsheet } from '../../../../framework/files';
import { proposedMagistratName } from '../../../../magistrat/domain/magistrat-name';
import { ObservationService } from '../../../../observation/observation.service';
import {
  formationLabel,
  prismaFormationEnumToFormationEnum,
} from '../../../../shared/mappers/formation.mapper';
import { PriorityEnumLabels } from '../../../../shared/mappers/priorite.mapper';
import { propositionOutcomeLabel } from '../../../../shared/proposition-outcome.enum';
import { sessionExportContext } from '../../domain/session-label';
import { AffectationVersionFinder } from '../finders/affectation-version.finder';

@Injectable()
export class ListPropositionsAsExcelQuery {
  constructor(
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,
    @Inject(forwardRef(() => ObservationService))
    private readonly observations: ObservationService,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(query: { sessionId: string }): Promise<StreamableFile> {
    const [session, observants] = await this.db.withTransaction(async () => {
      const version = await this.versions.last({
        sessionId: query.sessionId,
      });

      const txSession = await this.db.tx.session.findUnique({
        where: { id: query.sessionId, deletedAt: null },
        select: {
          date: true,
          formation: true,
          name: true,
          propositions: {
            orderBy: { number: 'asc' },
            select: {
              detectedMagistrat: { select: { firstName: true, lastName: true, marriedName: true } },
              id: true,
              name: true,
              number: true,
              currentPoste: true,
              grade: true,
              targetedGrade: true,
              targetedPoste: true,
              priorities: true,

              outcome: true,
              outcomeComment: true,

              observers: true,

              rapporteurIds: {
                where: { versionId: version.optionalId },
                select: {
                  user: {
                    select: { firstName: true, lastName: true },
                  },
                },
              },
            },
          },
        } satisfies Prisma.SessionSelect,
      });
      const txObservants = await this.observations.internalFindPropositionsObservants({
        propositionIds: new Set(txSession?.propositions.map(({ id }) => id)),
      });

      return [txSession, txObservants] as const;
    });

    if (!session) {
      throw new NotFoundException();
    }

    const formation = prismaFormationEnumToFormationEnum(session.formation);

    return this.spreadsheet.toFile({
      fileName: ['dossiers nomination', session.name, formationLabel(session.formation)],
      sheets: [
        Spreadsheet.sheet({
          columns: [
            { label: 'N°', type: 'number', valueOf: (proposition) => proposition.number, width: 6 },
            {
              label: 'Magistrat',
              required: true,
              type: 'longText',
              valueOf: (proposition) => proposedMagistratName(proposition),
              width: 22,
            },
            {
              label: 'Poste actuel',
              type: 'longText',
              valueOf: (proposition) => proposition.currentPoste,
              width: 30,
            },
            { label: 'Grade actuel', type: 'text', valueOf: (proposition) => proposition.grade, width: 8 },
            {
              label: 'Poste cible',
              type: 'longText',
              valueOf: (proposition) => proposition.targetedPoste,
              width: 30,
            },
            {
              label: 'Grade cible',
              type: 'text',
              valueOf: (proposition) => proposition.targetedGrade,
              width: 8,
            },
            {
              label: 'Rapporteurs',
              type: 'longText',
              valueOf: (proposition) => proposition.rapporteurIds.map(({ user }) => lastNameFirst(user)),
              width: 20,
            },
            {
              label: 'Observants',
              type: 'longText',
              valueOf: (proposition) => [
                ...(observants.get(proposition.id) ?? []).map(({ name }) => name),
                ...proposition.observers,
              ],
              width: 20,
            },
            {
              label: 'Priorité',
              type: 'text',
              valueOf: (proposition) => proposition.priorities.map((x) => PriorityEnumLabels[x]),
              width: 10,
            },
            {
              label: 'Issue',
              type: 'longText',
              valueOf: (proposition) =>
                proposition.outcome &&
                capitalize(propositionOutcomeLabel({ formation, outcome: proposition.outcome })),
              width: 16,
            },
            {
              label: "Commentaire de l'issue",
              type: 'longText',
              valueOf: (proposition) => (proposition.outcome ? proposition.outcomeComment : null),
              width: 30,
            },
          ],
          count: { one: 'dossier', other: 'dossiers' },
          emptyText: 'Aucun dossier dans cette session',
          name: 'Dossiers de nomination',
          rows: session.propositions,
          title: {
            context: sessionExportContext({
              date: DateOnly.fromUtcDate(session.date),
              formation,
              name: session.name,
            }),
            subject: 'Dossiers de nomination',
          },
        }),
      ],
    });
  }
}
