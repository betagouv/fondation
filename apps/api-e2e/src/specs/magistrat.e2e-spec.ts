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
      poste: {
        fonction: seed.fonctions.PR,
        grade: 'G3',
        juridiction: seed.juridictions['CA  LYON'],
      },
      targetPoste: {
        fonction: seed.fonctions.PR,
        grade: 'G3',
        juridiction: seed.juridictions['CA  GRENOBLE'],
      },
    },
    {
      firstName: 'GERTRUDE',
      lastName: 'MONTFERRAND',
      poste: {
        fonction: seed.fonctions.PR,
        grade: 'G3',
        juridiction: seed.juridictions['CA  AMIENS'],
      },
      targetPoste: {
        fonction: seed.fonctions.PG,
        grade: 'G3',
        juridiction: seed.juridictions['CA  MONTPELLIER'],
      },
    },
  ],
  createdAt: '22/04/2026',
  name: 'Transparence annuelle',
};

const test = base.extend('valrose', async ({ sessions }) => {
  const session = await sessions.createOne(VALROSE_SESSION);
  const [proposition, otherProposition] = session.propositions;

  return {
    magistratId: proposition!.magistratId,
    otherProposition: otherProposition!,
    proposition: proposition!,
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
      currentPoste: {
        fonction: { label: expect.any(String) },
        id: expect.any(Number),
        juridiction: { id: expect.any(String) },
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
    membre,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(97 + crypto.randomInt(26))).join('');
    const poste = {
      fonction: seed.fonctions.PR,
      grade: 'G3' as const,
      juridiction: seed.juridictions['CA  LYON'],
    };
    const candidate = { poste, targetPoste: poste };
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
      client: membre['@client'],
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
      currentPoste: {
        fonction: { id: 'PR', label: 'Procureur de la République' },
        juridiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
      },
      grade: 'G3',
      gradeAndJuridiction: 'G3 - CA LYON',
    });
  });

  test('should search a magistrat by a beginning of name that is also a French stop word', async ({
    expect,
    membre,
    sessions,
  }) => {
    const lastName = `LE${Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('')}`;
    const poste = {
      fonction: seed.fonctions.PR,
      grade: 'G3' as const,
      juridiction: seed.juridictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [{ firstName: 'PAUL', lastName, poste, targetPoste: poste }],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: membre['@client'],
      query: { search: 'le' },
      throwOnError: true,
    });

    expect(data.items).toContainEqual(expect.objectContaining({ name: `${lastName} Paul` }));
  });

  test('should search a magistrat by the beginning of their first name and of their last name together', async ({
    expect,
    membre,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const poste = {
      fonction: seed.fonctions.PR,
      grade: 'G3' as const,
      juridiction: seed.juridictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [
        { firstName: 'JEANNE', lastName, poste, targetPoste: poste },
        { firstName: 'PAUL', lastName, poste, targetPoste: poste },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: membre['@client'],
      query: { search: `jea ${lastName.slice(0, 8)}` },
      throwOnError: true,
    });

    expect(data.items.map((magistrat) => magistrat.name)).toEqual([`${lastName} Jeanne`]);
  });

  test('should search a magistrat by a name typed with an apostrophe and punctuation', async ({
    expect,
    membre,
    sessions,
  }) => {
    const name = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const poste = {
      fonction: seed.fonctions.PR,
      grade: 'G3' as const,
      juridiction: seed.juridictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [{ firstName: 'PAUL', lastName: `D'${name}`, poste, targetPoste: poste }],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: membre['@client'],
      query: { search: `d'${name.slice(0, 8)} !` },
      throwOnError: true,
    });

    expect(data.items.map((magistrat) => magistrat.name)).toEqual([`D'${name} Paul`]);
  });

  test('should search a magistrat by the beginning of their married name, with their used name', async ({
    expect,
    membre,
    sessions,
  }) => {
    const marriedName = Array.from({ length: 12 }, () => String.fromCharCode(97 + crypto.randomInt(26))).join('');
    const poste = {
      fonction: seed.fonctions.PR,
      grade: 'G3' as const,
      juridiction: seed.juridictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [
        {
          firstName: 'ISABELLE',
          lastName: 'GAUTHIER',
          marriedName,
          poste,
          targetPoste: poste,
          usedName: 'LEFEBVRE',
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await api.magistrats.searchMagistrats({
      client: membre['@client'],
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
    const path = { magistratId: session.propositions[0]!.magistratId };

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

  test('should sort the propositions by the name of their magistrat once LOLFI renamed them', async ({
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
    // the same LOLFI id renames the magistrat, the proposition of the first session keeps its imported name
    await sessions.createOne({
      ...VALROSE_SESSION,
      candidates: [{ ...brun!, lastName: 'ZOLA' }],
      id: crypto.randomInt(1_000, 900_000),
    });

    const { data } = await agent.sessions.listPropositions({
      path: { sessionId: session.id },
      query: { sortBy: 'name' },
      throwOnError: true,
    });

    expect(data.items.map(({ content }) => content.nomMagistrat)).toEqual(['MOREAU Bob', 'ZOLA Alice']);
  });

  test('should list the propositions of a magistrat', async ({ agent, expect, membre, valrose }) => {
    await agent.sessions.updatePropositionAuditionDate({
      body: {
        auditionDate: { day: 15, month: 9, year: 2026 },
        auditionTime: { hours: 14, minutes: 30 },
      },
      path: { propositionId: valrose.proposition.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const propositions = await agent.magistrats.listMagistratPropositions({
      path: { magistratId: valrose.magistratId },
    });
    expect(propositions.response?.status).toBe(200);
    expect(propositions.data).toMatchObject({ currentPageIndex: 1, totalCount: 1 });
    expect(propositions.data!.items[0]).toMatchObject({
      auditionDate: { day: 15, month: 9, year: 2026 },
      auditionRequired: true,
      auditionTime: { hours: 14, minutes: 30 },
      canScheduleAudition: true,
      id: valrose.proposition.id,
      issue: null,
      session: { id: valrose.session.id, status: 'TO_VALIDATE' },
      targetedGrade: 'G3',
    });

    const membrePropositions = await api.magistrats.listMagistratPropositions({
      client: membre['@client'],
      path: { magistratId: valrose.magistratId },
    });
    expect(membrePropositions.response?.status).toBe(200);
    expect(membrePropositions.data!.items[0]).toMatchObject({ id: valrose.proposition.id });
  });

  test('should list a proposition of the other formation to a membre without opening its session', async ({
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
    const { data } = await outsider.magistrats.listMagistratPropositions({
      path: { magistratId: valrose.magistratId },
      throwOnError: true,
    });
    expect(data.items[0]).toMatchObject({
      id: valrose.proposition.id,
      session: { canOpen: false, id: valrose.session.id },
    });
  });

  test('should expect an audition on an auditioned poste', async ({ agent, expect, valrose }) => {
    const propositions = await agent.magistrats.listMagistratPropositions({
      path: { magistratId: valrose.otherProposition.magistratId },
    });

    expect(propositions.response?.status).toBe(200);
    expect(propositions.data!.items.find(({ id }) => id === valrose.otherProposition.id)).toMatchObject({
      auditionRequired: true,
      canScheduleAudition: true,
    });
  });

  test('should no longer schedule an audition once the issue is final', async ({ agent, expect, valrose }) => {
    const issueRes = await agent.sessions.defineIssueProposition({
      body: { comment: null, issue: 'AVIS_CONFORME_OU_FAVORABLE' },
      path: { propositionId: valrose.otherProposition.id, sessionId: valrose.session.id },
    });
    expect(issueRes.response?.status).toBe(204);

    const propositions = await agent.magistrats.listMagistratPropositions({
      path: { magistratId: valrose.otherProposition.magistratId },
    });

    expect(propositions.response?.status).toBe(200);
    expect(propositions.data!.items.find(({ id }) => id === valrose.otherProposition.id)).toMatchObject({
      auditionRequired: true,
      canScheduleAudition: false,
    });
  });

  test('should give each proposition of a magistrat its published rapporteurs', async ({
    agent,
    expect,
    membre,
    valrose,
  }) => {
    await agent.sessions.affectRapporteurs({
      body: {
        items: [{ propositionId: valrose.proposition.id, rapporteurIds: [membre['@user']!.id] }],
      },
      path: { sessionId: valrose.session.id },
      throwOnError: true,
    });
    const unpublished = await agent.magistrats.listMagistratPropositions({
      path: { magistratId: valrose.magistratId },
    });
    expect(unpublished.data!.items[0]!.rapporteurs).toEqual([]);

    await agent.sessions.publishNominationSessionAffectationsVersion({
      path: { sessionId: valrose.session.id },
      throwOnError: true,
    });
    const published = await agent.magistrats.listMagistratPropositions({
      path: { magistratId: valrose.magistratId },
    });
    expect(published.data!.items[0]!.rapporteurs).toEqual([expect.objectContaining({ id: membre['@user']!.id })]);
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
      path: { propositionId: valrose.proposition.id, sessionId: valrose.session.id },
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

  test('should refuse an observation on a proposition of another session', async ({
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
      path: { propositionId: valrose.proposition.id, sessionId: otherSession.id },
    });

    expect(refused.response?.status).toBe(404);
  });

  test('should follow up on an observation and show it in the list of the propositions', async ({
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
      path: { propositionId: valrose.proposition.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const followedUp = await agent.observations.followUpOnObservation({
      body: { comment: null, followUp: 'ALERT' },
      path: {
        observationId: created.data!.id,
        propositionId: valrose.proposition.id,
        sessionId: valrose.session.id,
      },
    });
    expect(followedUp.response?.status).toBe(204);

    const propositions = await agent.sessions.listPropositions({ path: { sessionId: valrose.session.id } });
    const proposition = propositions.data!.items.find(({ id }) => id === valrose.proposition.id);
    expect(proposition!.observations).toEqual([expect.objectContaining({ followUp: 'ALERT', id: created.data!.id })]);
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
      path: { propositionId: valrose.proposition.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const observations = await agent.magistrats.listMagistratObservations({
      path: { magistratId: valrose.magistratId },
    });
    expect(observations.response?.status).toBe(200);
    expect(observations.data).toMatchObject({ totalCount: 1 });
    expect(observations.data!.items[0]).toMatchObject({
      dateReception: { day: 2, month: 5, year: 2026 },
      proposition: {
        auditionRequired: true,
        id: valrose.proposition.id,
        name: expect.stringMatching(/valrose/i),
        session: { id: valrose.session.id, status: 'TO_VALIDATE' },
      },
    });
  });

  test('should list the observations of a proposition with the propositions', async ({ agent, expect, valrose }) => {
    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Observation listée avec les dossiers',
          magistratId: valrose.magistratId,
        }),
      },
      path: { propositionId: valrose.proposition.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const propositions = await agent.sessions.listPropositions({ path: { sessionId: valrose.session.id } });
    const proposition = propositions.data!.items.find(({ id }) => id === valrose.proposition.id);

    expect(proposition!.observations).toEqual([
      expect.objectContaining({
        date: { day: 2, month: 5, year: 2026 },
        followUp: null,
        hasDescription: true,
        hasUserComment: false,
        magistrat: expect.objectContaining({ id: valrose.magistratId }),
      }),
    ]);
  });

  test('should name the observants in the export of the propositions', async ({ agent, expect, valrose }) => {
    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: "Observation reprise dans l'export",
          magistratId: valrose.magistratId,
        }),
      },
      path: { propositionId: valrose.proposition.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const exported = await agent.sessions.listPropositionsAsExcel({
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
    for (const [sessionId, propositionId] of [
      [valrose.session.id, valrose.proposition.id],
      [laterSession.id, laterSession.propositions[0]!.id],
    ] as const) {
      await agent.observations.createObservation({
        body: {
          form: observationForm({
            dateReception: '2026-05-02',
            description: 'Observation sur deux sessions',
            magistratId: valrose.magistratId,
          }),
        },
        path: { propositionId, sessionId },
        throwOnError: true,
      });
    }

    const listed = await agent.magistrats.listMagistratObservations({ path: { magistratId: valrose.magistratId } });
    expect(listed.data!.items.map(({ proposition }) => proposition.session.id)).toEqual([
      laterSession.id,
      valrose.session.id,
    ]);

    await agent.sessions.deleteNominationSession({ path: { sessionId: laterSession.id }, throwOnError: true });

    const remaining = await agent.magistrats.listMagistratObservations({
      path: { magistratId: valrose.magistratId },
    });
    expect(remaining.data).toMatchObject({ totalCount: 1 });
    expect(remaining.data!.items.map(({ proposition }) => proposition.session.id)).toEqual([valrose.session.id]);
  });

  test('should order the observations of a session by proposition number', async ({ agent, expect, valrose }) => {
    const { data: propositions } = await agent.sessions.listPropositions({
      path: { sessionId: valrose.session.id },
      throwOnError: true,
    });
    const [lowerProposition, higherProposition] = propositions.items.sort(
      (a, b) => a.content.numeroDeProposition! - b.content.numeroDeProposition!,
    );

    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Observation la plus ancienne, sur le plus petit numéro de dossier',
          magistratId: valrose.magistratId,
        }),
      },
      path: { propositionId: lowerProposition!.id, sessionId: valrose.session.id },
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
      path: { propositionId: higherProposition!.id, sessionId: valrose.session.id },
      throwOnError: true,
    });

    const observations = await agent.magistrats.listMagistratObservations({
      path: { magistratId: valrose.magistratId },
    });
    expect(observations.response?.status).toBe(200);
    expect(observations.data!.items.map((item) => item.proposition.id)).toEqual([
      lowerProposition!.id,
      higherProposition!.id,
    ]);
  });

  test('should share the audition of an observant between their observations only', async ({
    agent,
    expect,
    valrose,
  }) => {
    const [scheduled, other] = await Promise.all(
      [valrose.proposition, valrose.otherProposition].map((proposition) =>
        agent.observations
          .createObservation({
            body: { form: observationForm({ dateReception: '2026-05-02', magistratId: valrose.magistratId }) },
            path: { propositionId: proposition.id, sessionId: valrose.session.id },
            throwOnError: true,
          })
          .then(({ data }) => ({
            observationId: data!.id,
            propositionId: proposition.id,
            sessionId: valrose.session.id,
          })),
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

    const propositions = await agent.magistrats.listMagistratPropositions({
      path: { magistratId: valrose.magistratId },
      throwOnError: true,
    });
    expect(propositions.data!.items[0]).toMatchObject({ auditionDate: null, auditionTime: null });
  });

  test('should unschedule the audition of an observant', async ({ agent, expect, valrose }) => {
    const path = await agent.observations
      .createObservation({
        body: { form: observationForm({ dateReception: '2026-05-02', magistratId: valrose.magistratId }) },
        path: { propositionId: valrose.otherProposition.id, sessionId: valrose.session.id },
        throwOnError: true,
      })
      .then(({ data }) => ({
        observationId: data!.id,
        propositionId: valrose.otherProposition.id,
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
    const createObservation = (propositionId: string) =>
      agent.observations
        .createObservation({
          body: { form: observationForm({ dateReception: '2026-05-02', magistratId: valrose.magistratId }) },
          path: { propositionId, sessionId: valrose.session.id },
          throwOnError: true,
        })
        .then(({ data }) => ({ observationId: data!.id, propositionId, sessionId: valrose.session.id }));
    const first = await createObservation(valrose.proposition.id);
    const second = await createObservation(valrose.otherProposition.id);
    await agent.observations.scheduleObservantAudition({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 12, minutes: 30 } },
      path: first,
      throwOnError: true,
    });

    await agent.observations.deleteObservation({ path: first, throwOnError: true });
    const kept = await agent.observations.getObservationDetails({ path: second, throwOnError: true });
    expect(kept.data!.observant.audition).not.toBeNull();

    await agent.observations.deleteObservation({ path: second, throwOnError: true });
    const recreated = await createObservation(valrose.otherProposition.id);
    const details = await agent.observations.getObservationDetails({ path: recreated, throwOnError: true });
    expect(details.data!.observant.audition).toBeNull();
  });
});
