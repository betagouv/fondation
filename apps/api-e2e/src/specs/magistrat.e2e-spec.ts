import * as crypto from 'node:crypto';

import type { LolfiArchiveContent } from 'lolfi';

import { test as base } from '../fixtures.ts';
import * as api from '../generated/api/sdk.ts';
import { makeFile } from '../utils/files.ts';
import { observationForm } from '../utils/observation.ts';
import * as seed from '../utils/seed.ts';
import { sheetsOf } from '../utils/spreadsheet.ts';

const VALROSE_SESSION: LolfiArchiveContent['sessions'][number] = {
  candidates: [
    {
      civilite: 'MME',
      firstName: 'HONORINE',
      lastName: 'VALROSE',
      marriedName: 'DUBOIS',
      phone: '06.12.34.56.78',
      position: {
        function: seed.functions.PR,
        grade: 'G3',
        jurisdiction: seed.jurisdictions['CA  LYON'],
      },
      targetPosition: {
        function: seed.functions.PR,
        grade: 'G3',
        jurisdiction: seed.jurisdictions['CA  GRENOBLE'],
      },
    },
    {
      firstName: 'GERTRUDE',
      lastName: 'MONTFERRAND',
      position: {
        function: seed.functions.PR,
        grade: 'G3',
        jurisdiction: seed.jurisdictions['CA  AMIENS'],
      },
      targetPosition: {
        function: seed.functions.PG,
        grade: 'G3',
        jurisdiction: seed.jurisdictions['CA  MONTPELLIER'],
      },
    },
  ],
  createdAt: '22/04/2026',
  name: 'Transparence annuelle',
};

const test = base.extend('valrose', async ({ sessions }) => {
  const session = await sessions.createOne(VALROSE_SESSION);
  const [nominationFile, otherNominationFile] = session.files;

  return {
    magistratId: nominationFile!.magistratId,
    nominationFile: nominationFile!,
    otherNominationFile: otherNominationFile!,
    session,
  };
});

test.describe('Magistrat E2E', () => {
  test('should detail a magistrat', async ({ agent, expect, valrose }) => {
    const details = await agent.magistrats.detailMagistrat({
      path: { magistratId: valrose.magistratId },
    });

    expect(details.response?.status).toBe(200);
    expect(details.data).toMatchObject({
      currentPosition: {
        function: { label: expect.any(String) },
        id: expect.any(Number),
        jurisdiction: { id: expect.any(String) },
      },
      externalUrl: expect.any(String),
      firstName: expect.stringMatching(/^honorine$/i),
      id: valrose.magistratId,
      lastName: expect.stringMatching(/^valrose$/i),
      name: 'Mme\u00A0VALROSE\u00A0Honorine (ép. DUBOIS)',
      status: 'ACTIVE',
    });
  });

  test('should search magistrats by the beginning of their name, sorted by last name', async ({
    expect,
    member,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(97 + crypto.randomInt(26))).join('');
    const position = {
      function: seed.functions.PR,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['CA  LYON'],
    };
    const candidate = { position, targetPosition: position };
    await sessions.createOne({
      candidates: [
        { ...candidate, firstName: 'ALINE', lastName: `${lastName}B` },
        { ...candidate, firstName: 'ZOE', lastName: `${lastName}A` },
        { ...candidate, firstName: 'BRUNO', lastName: `${lastName}A` },
        { ...candidate, firstName: 'BRUNO', lastName: `${lastName}A` },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: member['@client'],
      query: { search: lastName.slice(0, 8) },
      throwOnError: true,
    });

    const homonymIds = data.items.slice(0, 2).map((magistrat) => magistrat.id);
    expect(homonymIds).toEqual(homonymIds.toSorted());
    expect(data.items.map((magistrat) => magistrat.name)).toEqual([
      `${lastName.toUpperCase()}A Bruno`,
      `${lastName.toUpperCase()}A Bruno`,
      `${lastName.toUpperCase()}A Zoe`,
      `${lastName.toUpperCase()}B Aline`,
    ]);
    expect(data.items[0]).toMatchObject({
      currentPosition: {
        function: { id: 'PR', label: 'Procureur de la République' },
        jurisdiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
      },
      grade: 'G3',
      gradeAndJurisdiction: 'G3 - CA LYON',
    });
  });

  test('should search a magistrat by a beginning of name that is also a French stop word', async ({
    expect,
    member,
    sessions,
  }) => {
    const lastName = `LE${Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('')}`;
    const position = {
      function: seed.functions.PR,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [{ firstName: 'PAUL', lastName, position, targetPosition: position }],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: member['@client'],
      query: { search: 'le' },
      throwOnError: true,
    });

    expect(data.items).toContainEqual(expect.objectContaining({ name: `${lastName} Paul` }));
  });

  test('should search a magistrat by the beginning of their first name and of their last name together', async ({
    expect,
    member,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const position = {
      function: seed.functions.PR,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [
        { firstName: 'JEANNE', lastName, position, targetPosition: position },
        { firstName: 'PAUL', lastName, position, targetPosition: position },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: member['@client'],
      query: { search: `jea ${lastName.slice(0, 8)}` },
      throwOnError: true,
    });

    expect(data.items.map((magistrat) => magistrat.name)).toEqual([`${lastName} Jeanne`]);
  });

  test('should search a magistrat by a name typed with an apostrophe and punctuation', async ({
    expect,
    member,
    sessions,
  }) => {
    const name = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const position = {
      function: seed.functions.PR,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [{ firstName: 'PAUL', lastName: `D'${name}`, position, targetPosition: position }],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: member['@client'],
      query: { search: `d'${name.slice(0, 8)} !` },
      throwOnError: true,
    });

    expect(data.items.map((magistrat) => magistrat.name)).toEqual([`D'${name} Paul`]);
  });

  test('should search a magistrat by the beginning of their married name, with their used name', async ({
    expect,
    member,
    sessions,
  }) => {
    const marriedName = Array.from({ length: 12 }, () => String.fromCharCode(97 + crypto.randomInt(26))).join('');
    const position = {
      function: seed.functions.PR,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [
        {
          firstName: 'ISABELLE',
          lastName: 'GAUTHIER',
          marriedName,
          position,
          targetPosition: position,
          usedName: 'LEFEBVRE',
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: member['@client'],
      query: { search: marriedName.slice(0, 8) },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      expect.objectContaining({
        name: `GAUTHIER Isabelle (ép. ${marriedName.toUpperCase()})`,
        usedName: 'LEFEBVRE',
      }),
    ]);
  });

  test('should list the LOLFI phone numbers of a magistrat', async ({ agent, expect, valrose }) => {
    const phoneNumbers = await agent.magistrats.listMagistratPhoneNumbers({
      path: { magistratId: valrose.magistratId },
    });

    expect(phoneNumbers.response?.status).toBe(200);
    expect(phoneNumbers.data).toEqual({
      items: [{ date: { day: 22, month: 4, year: 2026 }, number: '06.12.34.56.78', source: 'LOLFI' }],
    });
  });

  test('should list the saved phone numbers before the LOLFI ones', async ({ agent, expect, valrose }) => {
    const today = { day: expect.any(Number), month: expect.any(Number), year: expect.any(Number) };
    const lolfi = { date: { day: 22, month: 4, year: 2026 }, number: '06.12.34.56.78', source: 'LOLFI' };
    const { data: me } = await agent.auth.introspectSession();
    const savedBy = { id: me!.userId, name: expect.any(String) };

    await agent.magistrats.addMagistratPhoneNumber({
      body: { label: 'Domicile', number: '01 23 45 67 89' },
      path: { magistratId: valrose.magistratId },
      throwOnError: true,
    });
    const withHome = await agent.magistrats.listMagistratPhoneNumbers({
      path: { magistratId: valrose.magistratId },
    });
    expect(withHome.data!.items).toEqual([
      { date: today, id: expect.any(String), label: 'Domicile', number: '0123456789', savedBy, source: 'FONDATION' },
      lolfi,
    ]);

    await agent.magistrats.addMagistratPhoneNumber({
      body: { label: null, number: '+33 6 12 34 56 78' },
      path: { magistratId: valrose.magistratId },
      throwOnError: true,
    });
    const withMobile = await agent.magistrats.listMagistratPhoneNumbers({
      path: { magistratId: valrose.magistratId },
    });
    expect(withMobile.data!.items).toEqual([
      { date: today, id: expect.any(String), label: null, number: '0612345678', savedBy, source: 'FONDATION' },
      { date: today, id: expect.any(String), label: 'Domicile', number: '0123456789', savedBy, source: 'FONDATION' },
    ]);
  });

  test('should update then delete a saved phone number', async ({ agent, expect, valrose }) => {
    const path = { magistratId: valrose.magistratId };
    await agent.magistrats.addMagistratPhoneNumber({
      body: { label: 'Portable', number: '07 00 00 00 00' },
      path,
      throwOnError: true,
    });
    const added = await agent.magistrats.listMagistratPhoneNumbers({ path, throwOnError: true });
    const phoneNumberId = added.data.items.find((phoneNumber) => phoneNumber.source === 'FONDATION')!.id;

    await agent.magistrats.updateMagistratPhoneNumber({
      body: { label: 'Conjointe', number: '07 11 11 11 11' },
      path: { ...path, phoneNumberId },
      throwOnError: true,
    });
    const updated = await agent.magistrats.listMagistratPhoneNumbers({ path, throwOnError: true });
    expect(updated.data.items[0]).toMatchObject({ id: phoneNumberId, label: 'Conjointe', number: '0711111111' });

    const deleted = await agent.magistrats.deleteMagistratPhoneNumber({ path: { ...path, phoneNumberId } });
    expect(deleted.response?.status).toBe(204);
    const remaining = await agent.magistrats.listMagistratPhoneNumbers({ path, throwOnError: true });
    expect(remaining.data.items).toEqual([
      { date: { day: 22, month: 4, year: 2026 }, number: '06.12.34.56.78', source: 'LOLFI' },
    ]);
  });

  test('should keep the saved phone numbers when LOLFI is ingested again', async ({ agent, expect, sessions }) => {
    // the same LOLFI ids make the second ingestion update the magistrat instead of creating another one
    const candidate = { ...VALROSE_SESSION.candidates[0]!, id: crypto.randomInt(1_000, 900_000) };
    const lolfiSession = { ...VALROSE_SESSION, candidates: [candidate], id: crypto.randomInt(1_000, 900_000) };
    const session = await sessions.createOne(lolfiSession);
    const path = { magistratId: session.files[0]!.magistratId };

    await agent.magistrats.addMagistratPhoneNumber({
      body: { label: 'Conjointe', number: '07 00 00 00 00' },
      path,
      throwOnError: true,
    });
    await sessions.createOne({ ...lolfiSession, candidates: [{ ...candidate, phone: '06 98 76 54 32' }] });

    const phoneNumbers = await agent.magistrats.listMagistratPhoneNumbers({ path, throwOnError: true });
    expect(phoneNumbers.data.items).toEqual([
      {
        date: expect.any(Object),
        id: expect.any(String),
        label: 'Conjointe',
        number: '0700000000',
        savedBy: expect.any(Object),
        source: 'FONDATION',
      },
      { date: { day: 22, month: 4, year: 2026 }, number: '06 98 76 54 32', source: 'LOLFI' },
    ]);
  });

  test('should sort the nomination files by the name of their magistrat once LOLFI renamed them', async ({
    agent,
    expect,
    sessions,
  }) => {
    const [brun, moreau] = [
      { ...VALROSE_SESSION.candidates[1]!, firstName: 'ALICE', id: crypto.randomInt(1_000, 900_000), lastName: 'BRUN' },
      { ...VALROSE_SESSION.candidates[1]!, firstName: 'BOB', id: crypto.randomInt(1_000, 900_000), lastName: 'MOREAU' },
    ];
    const session = await sessions.createOne({
      ...VALROSE_SESSION,
      candidates: [brun!, moreau!],
      id: crypto.randomInt(1_000, 900_000),
    });
    // the same LOLFI id renames the magistrat, the nomination file of the first session keeps its imported name
    await sessions.createOne({
      ...VALROSE_SESSION,
      candidates: [{ ...brun!, lastName: 'ZOLA' }],
      id: crypto.randomInt(1_000, 900_000),
    });

    const { data } = await agent.sessions.listNominationFiles({
      path: { sessionId: session.id },
      query: { sortBy: 'name' },
      throwOnError: true,
    });

    expect(data.items.map(({ content }) => content.nomMagistrat)).toEqual(['MOREAU Bob', 'ZOLA Alice']);
  });

  test('should list the nomination files of a magistrat', async ({ agent, expect, member, valrose }) => {
    await agent.sessions.updateNominationFileAuditionDate({
      body: {
        auditionDate: { day: 15, month: 9, year: 2026 },
        auditionTime: { hours: 14, minutes: 30 },
      },
      path: { nominationFileId: valrose.nominationFile.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const nominationFiles = await agent.magistrats.listMagistratNominationFiles({
      path: { magistratId: valrose.magistratId },
    });
    expect(nominationFiles.response?.status).toBe(200);
    expect(nominationFiles.data).toMatchObject({ currentPageIndex: 1, totalCount: 1 });
    expect(nominationFiles.data!.items[0]).toMatchObject({
      auditionDate: { day: 15, month: 9, year: 2026 },
      auditionRequired: true,
      auditionTime: { hours: 14, minutes: 30 },
      canScheduleAudition: true,
      id: valrose.nominationFile.id,
      outcome: null,
      session: { id: valrose.session.id, status: 'TO_VALIDATE' },
      targetedGrade: 'G3',
    });

    const memberNominationFiles = await api.magistrats.listMagistratNominationFiles({
      client: member['@client'],
      path: { magistratId: valrose.magistratId },
    });
    expect(memberNominationFiles.response?.status).toBe(200);
    expect(memberNominationFiles.data!.items[0]).toMatchObject({ id: valrose.nominationFile.id });
  });

  test('should list a nomination file of the other formation to a member without opening its session', async ({
    agent,
    expect,
    logIn,
    valrose,
  }) => {
    const { data: session } = await agent.sessions.detailsNominationSession({
      path: { sessionId: valrose.session.id },
      throwOnError: true,
    });

    const outsider = await logIn(session.formation === 'PARQUET' ? 'MEMBRE_DU_SIEGE' : 'MEMBRE_DU_PARQUET');
    const { data } = await outsider.magistrats.listMagistratNominationFiles({
      path: { magistratId: valrose.magistratId },
      throwOnError: true,
    });
    expect(data.items[0]).toMatchObject({
      id: valrose.nominationFile.id,
      session: { canOpen: false, id: valrose.session.id },
    });
  });

  test('should expect an audition on an auditioned position', async ({ agent, expect, valrose }) => {
    const nominationFiles = await agent.magistrats.listMagistratNominationFiles({
      path: { magistratId: valrose.otherNominationFile.magistratId },
    });

    expect(nominationFiles.response?.status).toBe(200);
    expect(nominationFiles.data!.items.find(({ id }) => id === valrose.otherNominationFile.id)).toMatchObject({
      auditionRequired: true,
      canScheduleAudition: true,
    });
  });

  test('should no longer schedule an audition once the outcome is final', async ({ agent, expect, valrose }) => {
    const outcomeRes = await agent.sessions.defineNominationFileOutcome({
      body: { comment: null, outcome: 'VALIDATED' },
      path: { nominationFileId: valrose.otherNominationFile.id, sessionId: valrose.session.id },
    });
    expect(outcomeRes.response?.status).toBe(204);

    const nominationFiles = await agent.magistrats.listMagistratNominationFiles({
      path: { magistratId: valrose.otherNominationFile.magistratId },
    });

    expect(nominationFiles.response?.status).toBe(200);
    expect(nominationFiles.data!.items.find(({ id }) => id === valrose.otherNominationFile.id)).toMatchObject({
      auditionRequired: true,
      canScheduleAudition: false,
    });
  });

  test('should give each nomination file of a magistrat its published reporters', async ({
    agent,
    expect,
    member,
    valrose,
  }) => {
    await agent.sessions.affectReporters({
      body: {
        items: [{ nominationFileId: valrose.nominationFile.id, reporterIds: [member['@user']!.id] }],
      },
      path: { sessionId: valrose.session.id },
      throwOnError: true,
    });
    const unpublished = await agent.magistrats.listMagistratNominationFiles({
      path: { magistratId: valrose.magistratId },
    });
    expect(unpublished.data!.items[0]!.reporters).toEqual([]);

    await agent.sessions.publishNominationSessionAffectationsVersion({
      path: { sessionId: valrose.session.id },
      throwOnError: true,
    });
    const published = await agent.magistrats.listMagistratNominationFiles({
      path: { magistratId: valrose.magistratId },
    });
    expect(published.data!.items[0]!.reporters).toEqual([expect.objectContaining({ id: member['@user']!.id })]);
  });

  test('should list the attachments of the observations of a session', async ({ agent, expect, valrose }) => {
    const file = makeFile({ name: `courrier_${crypto.randomUUID()}.pdf`, type: 'application/pdf' });
    const created = await agent.observations.createObservation({
      body: {
        files: [file],
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Observation avec une pièce jointe',
          magistratId: valrose.magistratId,
        }),
      },
      path: { nominationFileId: valrose.nominationFile.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const attachments = await agent.observations.listObservationsAttachments({
      path: { sessionId: valrose.session.id },
      query: { magistratId: valrose.magistratId },
    });

    expect(attachments.response?.status).toBe(200);
    expect(attachments.data!.items).toEqual([
      expect.objectContaining({ name: file.name, observationId: created.data!.id }),
    ]);
  });

  test('should refuse an observation on a nomination file of another session', async ({
    agent,
    expect,
    sessions,
    valrose,
  }) => {
    const otherSession = await sessions.createOne({ ...VALROSE_SESSION, createdAt: '22/05/2026' });

    const refused = await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Observation déposée sur la mauvaise session',
          magistratId: valrose.magistratId,
        }),
      },
      path: { nominationFileId: valrose.nominationFile.id, sessionId: otherSession.id },
    });

    expect(refused.response?.status).toBe(404);
  });

  test('should follow up on an observation and show it in the list of the nomination files', async ({
    agent,
    expect,
    valrose,
  }) => {
    const created = await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Observation à suivre',
          magistratId: valrose.magistratId,
        }),
      },
      path: { nominationFileId: valrose.nominationFile.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const followedUp = await agent.observations.followUpOnObservation({
      body: { comment: null, followUp: 'ALERT' },
      path: {
        nominationFileId: valrose.nominationFile.id,
        observationId: created.data!.id,
        sessionId: valrose.session.id,
      },
    });
    expect(followedUp.response?.status).toBe(204);

    const files = await agent.sessions.listNominationFiles({ path: { sessionId: valrose.session.id } });
    const file = files.data!.items.find(({ id }) => id === valrose.nominationFile.id);
    expect(file!.observations).toEqual([expect.objectContaining({ followUp: 'ALERT', id: created.data!.id })]);
  });

  test('should list the observations received by a magistrat', async ({ agent, expect, valrose }) => {
    const withoutObservation = await agent.magistrats.listMagistratObservations({
      path: { magistratId: valrose.magistratId },
    });
    expect(withoutObservation.response?.status).toBe(200);
    expect(withoutObservation.data).toMatchObject({ items: [], totalCount: 0 });

    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Observation déposée pour le test E2E',
          magistratId: valrose.magistratId,
        }),
      },
      path: { nominationFileId: valrose.nominationFile.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const observations = await agent.magistrats.listMagistratObservations({
      path: { magistratId: valrose.magistratId },
    });
    expect(observations.response?.status).toBe(200);
    expect(observations.data).toMatchObject({ totalCount: 1 });
    expect(observations.data!.items[0]).toMatchObject({
      dateReception: { day: 2, month: 5, year: 2026 },
      nominationFile: {
        auditionRequired: true,
        id: valrose.nominationFile.id,
        name: expect.stringMatching(/valrose/i),
        session: { id: valrose.session.id, status: 'TO_VALIDATE' },
      },
    });
  });

  test('should list the observations of a nomination file with the nomination files', async ({
    agent,
    expect,
    valrose,
  }) => {
    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Observation listée avec les dossiers',
          magistratId: valrose.magistratId,
        }),
      },
      path: { nominationFileId: valrose.nominationFile.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const files = await agent.sessions.listNominationFiles({ path: { sessionId: valrose.session.id } });
    const file = files.data!.items.find(({ id }) => id === valrose.nominationFile.id);

    expect(file!.observations).toEqual([
      expect.objectContaining({
        date: { day: 2, month: 5, year: 2026 },
        followUp: null,
        hasDescription: true,
        hasUserComment: false,
        magistrat: expect.objectContaining({ id: valrose.magistratId }),
      }),
    ]);
  });

  test('should name the observants in the export of the nomination files', async ({ agent, expect, valrose }) => {
    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: "Observation reprise dans l'export",
          magistratId: valrose.magistratId,
        }),
      },
      path: { nominationFileId: valrose.nominationFile.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const exported = await agent.sessions.listNominationFilesAsExcel({
      parseAs: 'arrayBuffer',
      path: { sessionId: valrose.session.id },
      throwOnError: true,
    });

    const [sheet] = sheetsOf(exported.data);
    expect(sheet!.title).toBe(`Dossiers de nomination · ${valrose.session.name} · Parquet · 22/04/2026`);
    const row = sheet!.rows.find((cells) => /valrose/i.test(cells['Magistrat']!));
    expect(row!['Observants']).toBe('VALROSE Honorine (ép. DUBOIS)');
  });

  test('should list the observations of the most recent session first, without the deleted ones', async ({
    agent,
    expect,
    sessions,
    valrose,
  }) => {
    const laterSession = await sessions.createOne({ ...VALROSE_SESSION, createdAt: '22/05/2026' });
    for (const [sessionId, nominationFileId] of [
      [valrose.session.id, valrose.nominationFile.id],
      [laterSession.id, laterSession.files[0]!.id],
    ] as const) {
      await agent.observations.createObservation({
        body: {
          form: observationForm({
            dateReception: '2026-05-02',
            description: 'Observation sur deux sessions',
            magistratId: valrose.magistratId,
          }),
        },
        path: { nominationFileId, sessionId },
        throwOnError: true,
      });
    }

    const listed = await agent.magistrats.listMagistratObservations({ path: { magistratId: valrose.magistratId } });
    expect(listed.data!.items.map(({ nominationFile }) => nominationFile.session.id)).toEqual([
      laterSession.id,
      valrose.session.id,
    ]);

    await agent.sessions.deleteNominationSession({ path: { sessionId: laterSession.id }, throwOnError: true });

    const remaining = await agent.magistrats.listMagistratObservations({
      path: { magistratId: valrose.magistratId },
    });
    expect(remaining.data).toMatchObject({ totalCount: 1 });
    expect(remaining.data!.items.map(({ nominationFile }) => nominationFile.session.id)).toEqual([valrose.session.id]);
  });

  test('should order the observations of a session by nomination file number', async ({ agent, expect, valrose }) => {
    const { data: files } = await agent.sessions.listNominationFiles({
      path: { sessionId: valrose.session.id },
      throwOnError: true,
    });
    const [lowerFile, higherFile] = files.items.sort((a, b) => a.content.numeroDeDossier! - b.content.numeroDeDossier!);

    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Observation la plus ancienne, sur le plus petit numéro de dossier',
          magistratId: valrose.magistratId,
        }),
      },
      path: { nominationFileId: lowerFile!.id, sessionId: valrose.session.id },
      throwOnError: true,
    });
    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-06-01',
          description: 'Observation la plus récente, sur le plus grand numéro de dossier',
          magistratId: valrose.magistratId,
        }),
      },
      path: { nominationFileId: higherFile!.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const observations = await agent.magistrats.listMagistratObservations({
      path: { magistratId: valrose.magistratId },
    });
    expect(observations.response?.status).toBe(200);
    expect(observations.data!.items.map((item) => item.nominationFile.id)).toEqual([lowerFile!.id, higherFile!.id]);
  });

  test('should share the audition of an observant between their observations only', async ({
    agent,
    expect,
    valrose,
  }) => {
    const [scheduled, other] = await Promise.all(
      [valrose.nominationFile, valrose.otherNominationFile].map((file) =>
        agent.observations
          .createObservation({
            body: { form: observationForm({ dateReception: '2026-05-02', magistratId: valrose.magistratId }) },
            path: { nominationFileId: file.id, sessionId: valrose.session.id },
            throwOnError: true,
          })
          .then(({ data }) => ({ nominationFileId: file.id, observationId: data!.id, sessionId: valrose.session.id })),
      ),
    );

    const response = await agent.observations.scheduleObservantAudition({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 12, minutes: 30 } },
      path: scheduled!,
    });
    expect(response.response?.status).toBe(204);

    const details = await agent.observations.getObservationDetails({ path: other!, throwOnError: true });
    expect(details.data!.observant.audition).toMatchObject({
      date: { day: 12, month: 12, year: 2028 },
      time: { hours: 12, minutes: 30 },
    });

    const nominationFiles = await agent.magistrats.listMagistratNominationFiles({
      path: { magistratId: valrose.magistratId },
      throwOnError: true,
    });
    expect(nominationFiles.data!.items[0]).toMatchObject({ auditionDate: null, auditionTime: null });
  });

  test('should unschedule the audition of an observant', async ({ agent, expect, valrose }) => {
    const path = await agent.observations
      .createObservation({
        body: { form: observationForm({ dateReception: '2026-05-02', magistratId: valrose.magistratId }) },
        path: { nominationFileId: valrose.otherNominationFile.id, sessionId: valrose.session.id },
        throwOnError: true,
      })
      .then(({ data }) => ({
        nominationFileId: valrose.otherNominationFile.id,
        observationId: data!.id,
        sessionId: valrose.session.id,
      }));
    await agent.observations.scheduleObservantAudition({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 12, minutes: 30 } },
      path,
      throwOnError: true,
    });

    const response = await agent.observations.scheduleObservantAudition({
      body: { auditionDate: null, auditionTime: null },
      path,
    });
    expect(response.response?.status).toBe(204);

    const details = await agent.observations.getObservationDetails({ path, throwOnError: true });
    expect(details.data!.observant.audition).toBeNull();
  });

  test('should drop the audition of an observant with their last observation of the session', async ({
    agent,
    expect,
    valrose,
  }) => {
    const createObservation = (nominationFileId: string) =>
      agent.observations
        .createObservation({
          body: { form: observationForm({ dateReception: '2026-05-02', magistratId: valrose.magistratId }) },
          path: { nominationFileId, sessionId: valrose.session.id },
          throwOnError: true,
        })
        .then(({ data }) => ({ nominationFileId, observationId: data!.id, sessionId: valrose.session.id }));
    const first = await createObservation(valrose.nominationFile.id);
    const second = await createObservation(valrose.otherNominationFile.id);
    await agent.observations.scheduleObservantAudition({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 12, minutes: 30 } },
      path: first,
      throwOnError: true,
    });

    await agent.observations.deleteObservation({ path: first, throwOnError: true });
    const kept = await agent.observations.getObservationDetails({ path: second, throwOnError: true });
    expect(kept.data!.observant.audition).not.toBeNull();

    await agent.observations.deleteObservation({ path: second, throwOnError: true });
    const recreated = await createObservation(valrose.otherNominationFile.id);
    const details = await agent.observations.getObservationDetails({ path: recreated, throwOnError: true });
    expect(details.data!.observant.audition).toBeNull();
  });
});
