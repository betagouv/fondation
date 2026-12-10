import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { capitalize } from '../../../../../utils/capitalize';
import { DateOnly } from '../../../../../utils/date-only';
import { formatPhoneNumber } from '../../../../../utils/format-phone-number';
import { Db } from '../../../../framework/database';
import { Spreadsheet } from '../../../../framework/files';
import { formationLabel } from '../../../../shared/mappers/formation.mapper';
import type { RoleEnum } from '../../../../shared/role.enum';
import { sessionExportContext } from '../../domain/session-label';
import { SessionAuditionsFinder } from '../finders/session-auditions.finder';
import { NominationSessionFinder } from '../finders/transparence-session.finder';

import { sortByName } from './list-session-auditions.query';

const ROLE_LABELS = { OBSERVANT: 'Observant', PROPOSED: 'Proposé' } as const;

@Injectable()
export class ListSessionAuditionsAsExcelQuery {
  constructor(
    private readonly db: Db,
    private readonly sessionAuditions: SessionAuditionsFinder,
    private readonly sessions: NominationSessionFinder,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(query: { role: RoleEnum; sessionId: string }): Promise<StreamableFile> {
    const { auditions, session } = await this.db.withTransaction(async () => ({
      auditions: await this.sessionAuditions.find(query),
      session: (await this.sessions.find({ sessionIds: [query.sessionId] })).get(query.sessionId),
    }));
    if (!session) throw new NotFoundException();

    return this.spreadsheet.toFile({
      fileName: ['auditions', session.name, formationLabel(session.formation)],
      sheets: [
        Spreadsheet.sheet({
          columns: [
            {
              label: 'Magistrat',
              required: true,
              type: 'longText',
              valueOf: (audition) => audition.magistrat.name,
              width: 25,
            },
            {
              label: 'Poste actuel',
              type: 'longText',
              valueOf: (audition) => audition.magistrat.currentPosition,
              width: 35,
            },
            { label: 'Qualité', type: 'text', valueOf: (audition) => ROLE_LABELS[audition.role], width: 10 },
            {
              label: 'Proposition(s)',
              type: 'longText',
              valueOf: (audition) => audition.propositions.map(({ label }) => label),
              width: 35,
            },
            {
              label: 'Date',
              type: 'date',
              valueOf: (audition) => audition.audition && DateOnly.fromJson(audition.audition.date),
              whenEmpty: 'À programmer',
              width: 12,
            },
            {
              label: 'Heure',
              type: 'time',
              valueOf: (audition) => audition.audition?.time ?? null,
              width: 7,
            },
            {
              label: 'Rapporteurs',
              type: 'longText',
              valueOf: (audition) =>
                audition.reporters.map(
                  ({ firstName, lastName }) => `${lastName.toUpperCase()} ${capitalize(firstName)}`,
                ),
              width: 20,
            },
            {
              label: 'Téléphone',
              type: 'text',
              valueOf: (audition) =>
                audition.contact?.phoneNumber ? formatPhoneNumber(audition.contact.phoneNumber.number) : null,
              width: 15,
            },
            {
              label: 'Étiquette',
              type: 'text',
              valueOf: (audition) => audition.contact?.phoneNumber?.label ?? null,
              width: 12,
            },
            {
              label: 'Courriel',
              type: 'text',
              valueOf: (audition) => audition.contact?.email ?? null,
              width: 26,
            },
          ],
          count: { one: 'audition', other: 'auditions' },
          emptyText: 'Aucune audition dans cette session',
          name: 'Auditions',
          rows: auditions.sort(sortByName),
          title: { context: sessionExportContext(session), subject: 'Auditions' },
        }),
      ],
    });
  }
}
