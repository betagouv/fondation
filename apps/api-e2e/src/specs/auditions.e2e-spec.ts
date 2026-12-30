import type { LolfiArchiveContent } from 'lolfi';

import { test as base } from '../fixtures.ts';
import * as api from '../generated/api/sdk.ts';
import { observationForm } from '../utils/observation.ts';
import * as seed from '../utils/seed.ts';
import { sheetsOf } from '../utils/spreadsheet.ts';

const SESSION: LolfiArchiveContent['sessions'][number] = {
  candidates: [
    {
      firstName: 'HONORINE',
      lastName: 'VALROSE',
      phone: '06.12.34.56.78',
      poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
      targetPoste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  GRENOBLE'] },
    },
    {
      firstName: 'GERTRUDE',
      lastName: 'MONTFERRAND',
      phone: '01 02 03 04 05',
      poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  AMIENS'] },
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

const SIEGE_SESSION: LolfiArchiveContent['sessions'][number] = {
  candidates: [
    {
      firstName: 'ALIX',
      lastName: 'FOURNERAY',
      poste: { fonction: seed.fonctions.P, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
      targetPoste: {
        fonction: seed.fonctions.P,
        grade: 'G3',
        juridiction: seed.juridictions['CA  GRENOBLE'],
      },
    },
  ],
  createdAt: '22/04/2026',
  name: 'Transparence du siège',
};

const test = base.extend('session', async ({ sessions }) => {
  const session = await sessions.createOne(SESSION);

  return {
    id: session.id,
    montferrand: session.propositions[1]!,
    name: session.name,
    valrose: session.propositions[0]!,
  };
});

test.describe('Auditions E2E', () => {
  test('should list the propositions whose audition is to schedule', async ({ agent, expect, session }) => {
    const auditions = await agent.sessions.listSessionAuditions({
      path: { sessionId: session.id },
      throwOnError: true,
    });

    expect(auditions.data!.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          audition: null,
          propositions: [expect.objectContaining({ propositionId: session.montferrand.id })],
          role: 'PROPOSED',
        }),
      ]),
    );
  });

  test('should list a proposition once the secretariat requests its audition', async ({ agent, expect, sessions }) => {
    const siege = await sessions.createOne(SIEGE_SESSION);
    const proposition = siege.propositions[0]!;

    await agent.sessions.updatePropositionAuditionRequest({
      body: { requested: true },
      path: { propositionId: proposition.id, sessionId: siege.id },
      throwOnError: true,
    });

    const auditions = await agent.sessions.listSessionAuditions({
      path: { sessionId: siege.id },
      throwOnError: true,
    });

    expect(auditions.data!.items).toMatchObject([
      { audition: null, propositions: [{ propositionId: proposition.id }] },
    ]);
  });

  test('should no longer list a proposition whose scheduled audition the secretariat dismisses', async ({
    agent,
    expect,
    sessions,
  }) => {
    const siege = await sessions.createOne(SIEGE_SESSION);
    const proposition = siege.propositions[0]!;
    const path = { propositionId: proposition.id, sessionId: siege.id };
    await agent.sessions.updatePropositionAuditionRequest({ body: { requested: true }, path, throwOnError: true });
    await agent.sessions.updatePropositionAuditionDate({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 9, minutes: 30 } },
      path,
      throwOnError: true,
    });

    await agent.sessions.updatePropositionAuditionRequest({ body: { requested: false }, path, throwOnError: true });
    const auditions = await agent.sessions.listSessionAuditions({
      path: { sessionId: siege.id },
      throwOnError: true,
    });

    expect(auditions.data!.items).toEqual([]);
  });

  test('should list a proposed magistrat and an observant heard in the session', async ({ agent, expect, session }) => {
    await agent.sessions.updatePropositionAuditionDate({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 9, minutes: 30 } },
      path: { propositionId: session.montferrand.id, sessionId: session.id },
      throwOnError: true,
    });
    const observationId = await agent.observations
      .createObservation({
        body: {
          form: observationForm({
            dateReception: '2026-05-02',
            magistratId: session.valrose.magistratId,
          }),
        },
        path: { propositionId: session.montferrand.id, sessionId: session.id },
        throwOnError: true,
      })
      .then(({ data }) => data!.id);
    await agent.observations.scheduleObservantAudition({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 10, minutes: 30 } },
      path: { observationId, propositionId: session.montferrand.id, sessionId: session.id },
      throwOnError: true,
    });

    const auditions = await agent.sessions.listSessionAuditions({
      path: { sessionId: session.id },
      throwOnError: true,
    });

    expect(auditions.data!.items.filter(({ audition }) => audition)).toMatchObject([
      {
        audition: { time: { hours: 9, minutes: 30 } },
        propositions: [{ observationId: null, propositionId: session.montferrand.id }],
        role: 'PROPOSED',
      },
      {
        audition: { time: { hours: 10, minutes: 30 } },
        magistrat: { id: session.valrose.magistratId },
        propositions: [{ observationId, propositionId: session.montferrand.id }],
        role: 'OBSERVANT',
      },
    ]);
  });
  test('should have nothing to publish while no audition date waits for the membres', async ({
    agent,
    expect,
    session,
  }) => {
    const publication = await agent.sessions.detailLastSessionAuditionsPublication({
      path: { sessionId: session.id },
      throwOnError: true,
    });

    expect(publication.data).toEqual({ lastPublished: null, status: 'NOTHING_TO_PUBLISH' });
  });

  test('should publish the auditions to the membres', async ({ agent, expect, session }) => {
    await agent.sessions.publishSessionAuditions({ path: { sessionId: session.id }, throwOnError: true });

    const publication = await agent.sessions.detailLastSessionAuditionsPublication({
      path: { sessionId: session.id },
      throwOnError: true,
    });

    expect(publication.data).toMatchObject({ lastPublished: { by: expect.any(Object) }, status: 'PUBLISHED' });
  });

  test('should tell the auditions changed since their publication', async ({ agent, expect, session }) => {
    await agent.sessions.publishSessionAuditions({ path: { sessionId: session.id }, throwOnError: true });
    await agent.sessions.updatePropositionAuditionDate({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 9, minutes: 30 } },
      path: { propositionId: session.montferrand.id, sessionId: session.id },
      throwOnError: true,
    });

    const publication = await agent.sessions.detailLastSessionAuditionsPublication({
      path: { sessionId: session.id },
      throwOnError: true,
    });

    expect(publication.data!.status).toBe('UNPUBLISHED_CHANGES');
  });
  test('should show the membres the published auditions without their contact', async ({
    agent,
    expect,
    membre,
    session,
  }) => {
    await agent.sessions.publishSessionAuditions({ path: { sessionId: session.id }, throwOnError: true });

    const auditions = await api.sessions.listSessionAuditions({
      client: membre['@client'],
      path: { sessionId: session.id },
      throwOnError: true,
    });

    expect(auditions.data!.items.map(({ contact }) => contact)).toEqual([null, null]);
    expect(auditions.data!.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          propositions: [expect.objectContaining({ propositionId: session.montferrand.id })],
        }),
      ]),
    );
  });

  test('should show the membres an audition to schedule until its date is published', async ({
    agent,
    expect,
    membre,
    sessions,
  }) => {
    const siege = await sessions.createOne(SIEGE_SESSION);
    const path = { propositionId: siege.propositions[0]!.id, sessionId: siege.id };
    const listMembreAuditions = () =>
      api.sessions
        .listSessionAuditions({ client: membre['@client'], path: { sessionId: siege.id }, throwOnError: true })
        .then(({ data }) => data!.items.map(({ audition }) => audition));

    await agent.sessions.updatePropositionAuditionRequest({ body: { requested: true }, path, throwOnError: true });
    await agent.sessions.updatePropositionAuditionDate({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 9, minutes: 30 } },
      path,
      throwOnError: true,
    });
    expect(await listMembreAuditions()).toEqual([null]);

    await agent.sessions.publishSessionAuditions({ path: { sessionId: siege.id }, throwOnError: true });
    expect(await listMembreAuditions()).toMatchObject([{ time: { hours: 9, minutes: 30 } }]);
  });

  test('should give the latest saved phone number of a magistrat, else the LOLFI one', async ({
    agent,
    expect,
    session,
  }) => {
    await agent.magistrats.addMagistratPhoneNumber({
      body: { label: 'Conjointe', number: '07 00 00 00 00' },
      path: { magistratId: session.valrose.magistratId },
      throwOnError: true,
    });

    const auditions = await agent.sessions.listSessionAuditions({
      path: { sessionId: session.id },
      throwOnError: true,
    });

    const phoneNumberOf = (magistratId: string | null) =>
      auditions.data!.items.find(({ magistrat }) => magistrat.id === magistratId)?.contact?.phoneNumber;
    expect(phoneNumberOf(session.valrose.magistratId)).toEqual({
      label: 'Conjointe',
      number: '0700000000',
    });
    expect(phoneNumberOf(session.montferrand.magistratId)).toEqual({
      label: null,
      number: '01 02 03 04 05',
    });

    const exported = await agent.sessions.listSessionAuditionsAsExcel({
      parseAs: 'arrayBuffer',
      path: { sessionId: session.id },
      throwOnError: true,
    });

    const [sheet] = sheetsOf(exported.data);
    expect(sheet!.rows.map((row) => [row['Magistrat'], row['Téléphone'], row['Étiquette']])).toEqual([
      [expect.stringContaining('MONTFERRAND'), '01 02 03 04 05', ''],
      [expect.stringContaining('VALROSE'), '07 00 00 00 00', 'Conjointe'],
    ]);
  });

  test('should export the auditions of a session, those without a date as to schedule', async ({
    agent,
    expect,
    session,
  }) => {
    await agent.sessions.updatePropositionAuditionDate({
      body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 9, minutes: 30 } },
      path: { propositionId: session.montferrand.id, sessionId: session.id },
      throwOnError: true,
    });

    const exported = await agent.sessions.listSessionAuditionsAsExcel({
      parseAs: 'arrayBuffer',
      path: { sessionId: session.id },
      throwOnError: true,
    });

    expect(exported.response.headers.get('content-disposition')).toMatch(
      /"TEST-auditions-transparence-annuelle-\d+-parquet-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    const [sheet] = sheetsOf(exported.data);
    expect(sheet!.title).toBe(`Auditions · ${session.name} · Parquet · 22/04/2026`);
    expect(sheet!.rows.map((row) => [row['Magistrat'], row['Date'], row['Heure']])).toEqual([
      [expect.stringContaining('MONTFERRAND'), '12/12/2028', '09:30'],
      [expect.stringContaining('VALROSE'), 'À programmer', ''],
    ]);
  });
});
