import * as crypto from 'node:crypto';

import { faker } from '@faker-js/faker/locale/fr';

import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import { GenderEnum } from '../../../shared/gender.enum';
import { PRESIDENCES, SECRETAIRE_GENERAL_FONCTIONS } from '../../../shared/user-fonction-au-csm.enum';

import { ProcesVerbalMembre } from './proces-verbal-membre';
import { ProcesVerbalMembresList } from './proces-verbal-membre-list';
import { ProcesVerbalOrdreDuJour } from './proces-verbal-ordre-du-jour';
import { ProcesVerbalPresidentDeSeance } from './proces-verbal-president-de-seance';
import { ProcesVerbalSecretaireDeSeance } from './proces-verbal-secretaire-de-seance';
import { ProcesVerbalSessionMeeting } from './proces-verbal-session-meeting';
import type { PlainProcesVerbalSnapshot } from './snapshot/proces-verbal-snapshot';
import { ProcesVerbalSnapshotFile } from './snapshot/proces-verbal-snapshot-file';

export const JOHN_DOE = { id: 'membre-doe', name: 'M. John DOE' };

export function makeSecretaireDeSeance(
  props: Partial<Parameters<(typeof ProcesVerbalSecretaireDeSeance)['from']>[0]> = {},
): Parameters<(typeof ProcesVerbalSecretaireDeSeance)['from']>[0] {
  return {
    firstName: faker.person.firstName(),
    fonctionAuCsm: faker.helpers.arrayElement(SECRETAIRE_GENERAL_FONCTIONS),
    gender: faker.helpers.enumValue(GenderEnum),
    id: crypto.randomUUID(),
    lastName: faker.person.lastName(),
    role: 'SECRETARIAT_GENERAL',
    titre: null,

    ...props,
  } satisfies Parameters<(typeof ProcesVerbalSecretaireDeSeance)['from']>[0];
}

export function makeMembre(
  props: Partial<Parameters<(typeof ProcesVerbalMembre)['from']>[0]> = {},
): Parameters<(typeof ProcesVerbalMembre)['from']>[0] {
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
  } satisfies Parameters<(typeof ProcesVerbalMembre)['from']>[0];
}

export function makePresidentDeSeance(
  props: Partial<Parameters<(typeof ProcesVerbalPresidentDeSeance)['from']>[0]> = {},
): Parameters<(typeof ProcesVerbalPresidentDeSeance)['from']>[0] {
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
  } satisfies Parameters<(typeof ProcesVerbalPresidentDeSeance)['from']>[0];
}

export function makeSnapshot(props: Partial<PlainProcesVerbalSnapshot> = {}): PlainProcesVerbalSnapshot {
  return {
    files: new Map([
      [
        'file-1',
        ProcesVerbalSnapshotFile.from({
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

    membres: ProcesVerbalMembresList.from(
      [0, 1, 2].map((id) => ProcesVerbalMembre.from(makeMembre({ id: `membre-${id}` }))),
    ),
    ordreDuJour: ProcesVerbalOrdreDuJour.from({
      ignoreProcesVerbalId: makeId('ProcesVerbalId', 'or-1'),
      ordreDuJour: {
        id: 'ordreDuJour-1',
        formation: 'PARQUET',
        procesVerbalId: null,
        date: new DateOnly(2026, 3, 1),
        session: { id: 'session-1', date: new DateOnly(2026, 2, 20) },
      },
    }),

    presidentDeSeance: ProcesVerbalPresidentDeSeance.from(makePresidentDeSeance()),

    secretaireDeSeance: ProcesVerbalSecretaireDeSeance.from(makeSecretaireDeSeance()),

    sessionMeeting: ProcesVerbalSessionMeeting.from({
      date: DateOnly.fromJson({ day: 10, month: 4, year: 2026 }),
      endTime: { hours: 18, minutes: 10, seconds: 0 },
      startTime: { hours: 18, minutes: 0, seconds: 0 },
    }),

    ...props,
  };
}
