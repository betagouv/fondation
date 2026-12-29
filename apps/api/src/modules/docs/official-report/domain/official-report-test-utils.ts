import * as crypto from 'node:crypto';

import { faker } from '@faker-js/faker/locale/fr';

import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import { GenderEnum } from '../../../shared/gender.enum';
import { PRESIDENCES, SECRETAIRE_GENERAL_FONCTIONS } from '../../../shared/user-fonction-au-csm.enum';

import { OfficialReportMembre } from './official-report-membre';
import { OfficialReportMembresList } from './official-report-membre-list';
import { OfficialReportOrdreDuJour } from './official-report-ordre-du-jour';
import { OfficialReportPresidentDeSeance } from './official-report-president-de-seance';
import { OfficialReportSecretaireDeSeance } from './official-report-secretaire-de-seance';
import { OfficialReportSessionMeeting } from './official-report-session-meeting';
import type { PlainOfficialReportSnapshot } from './snapshot/official-report-snapshot';
import { OfficialReportSnapshotFile } from './snapshot/official-report-snapshot-file';

export const JOHN_DOE = { id: 'membre-doe', name: 'M. John DOE' };

export function makeSecretaireDeSeance(
  props: Partial<Parameters<(typeof OfficialReportSecretaireDeSeance)['from']>[0]> = {},
): Parameters<(typeof OfficialReportSecretaireDeSeance)['from']>[0] {
  return {
    firstName: faker.person.firstName(),
    fonctionAuCsm: faker.helpers.arrayElement(SECRETAIRE_GENERAL_FONCTIONS),
    gender: faker.helpers.enumValue(GenderEnum),
    id: crypto.randomUUID(),
    lastName: faker.person.lastName(),
    role: 'SECRETARIAT_GENERAL',
    titre: null,

    ...props,
  } satisfies Parameters<(typeof OfficialReportSecretaireDeSeance)['from']>[0];
}

export function makeMembre(
  props: Partial<Parameters<(typeof OfficialReportMembre)['from']>[0]> = {},
): Parameters<(typeof OfficialReportMembre)['from']>[0] {
  return {
    expectedFormation: 'PARQUET',
    firstName: faker.person.firstName(),
    fonctionAuCsm: faker.helpers.arrayElement([...PRESIDENCES, null]),
    gender: faker.helpers.enumValue(GenderEnum),
    id: crypto.randomUUID(),
    isAbsent: false,
    lastName: faker.person.lastName(),
    role: 'MEMBRE_COMMUN',
    sort: crypto.randomInt(1, 10_000),
    titre: null,

    ...props,
  } satisfies Parameters<(typeof OfficialReportMembre)['from']>[0];
}

export function makePresidentDeSeance(
  props: Partial<Parameters<(typeof OfficialReportPresidentDeSeance)['from']>[0]> = {},
): Parameters<(typeof OfficialReportPresidentDeSeance)['from']>[0] {
  return {
    expectedFormation: 'PARQUET',
    firstName: faker.person.firstName(),
    fonctionAuCsm: faker.helpers.arrayElement([...PRESIDENCES, null]),
    gender: faker.helpers.enumValue(GenderEnum),
    id: crypto.randomUUID(),
    lastName: faker.person.lastName(),
    role: 'MEMBRE_COMMUN',
    sort: crypto.randomInt(1, 10_000),
    titre: null,

    ...props,
  } satisfies Parameters<(typeof OfficialReportPresidentDeSeance)['from']>[0];
}

export function makeSnapshot(props: Partial<PlainOfficialReportSnapshot> = {}): PlainOfficialReportSnapshot {
  return {
    files: new Map([
      [
        'file-1',
        OfficialReportSnapshotFile.from({
          nominationFileId: 'file-1',
          hasManuallyEditedHtml: false,
          note: { html: null, outdatedBy: null, status: 'GENERATED' },
          membresDeportes: [],
          rapporteurs: [JOHN_DOE],
          outcome: { value: 'VALIDATED', comment: null },
        }),
      ],
    ]),
    hasRenunciation: true,
    justiceDepartmentContactId: 1000n,
    manuallyEditedPart: { conclusion: false, intro: false },

    membres: OfficialReportMembresList.from(
      [0, 1, 2].map((id) => OfficialReportMembre.from(makeMembre({ id: `membre-${id}` }))),
    ),
    ordreDuJour: OfficialReportOrdreDuJour.from({
      ignoreOfficialReportId: makeId('OfficialReportId', 'or-1'),
      ordreDuJour: {
        id: 'ordreDuJour-1',
        formation: 'PARQUET',
        officialReportId: null,
        date: new DateOnly(2026, 3, 1),
        session: { id: 'session-1', date: new DateOnly(2026, 2, 20) },
      },
    }),

    presidentDeSeance: OfficialReportPresidentDeSeance.from(makePresidentDeSeance()),

    secretaireDeSeance: OfficialReportSecretaireDeSeance.from(makeSecretaireDeSeance()),

    sessionMeeting: OfficialReportSessionMeeting.from({
      date: DateOnly.fromJson({ day: 10, month: 4, year: 2026 }),
      endTime: { hours: 18, minutes: 10, seconds: 0 },
      startTime: { hours: 18, minutes: 0, seconds: 0 },
    }),

    ...props,
  };
}
