import * as crypto from 'node:crypto';

import { targetPoste, test, uniquePrecision } from '../fixtures.ts';
import type { DeclareVacancePosteDto } from '../generated/api/types.ts';
import type { TestStepsAdmin } from '../steps.ts';
import { isoDate } from '../utils/date.ts';
import { makeFile } from '../utils/files.ts';
import * as seed from '../utils/seed.ts';
import { sheetsOf } from '../utils/spreadsheet.ts';

/** fixed far from any alert, so that the scenarios keep their alerts whatever the day they run */
const TWO_YEARS_AGO = { months: 0, years: -2 };
const YOUNG_BIRTH_DATE = '01/01/1980';

test.describe('Veille des postes E2E', () => {
  test('should declare a vacance with its attachment, then come back to the computed status', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  GRASSE'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          poste: president,
          targetPoste: president,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items[0]!;
    };
    const path = vacancePathOf(await listed());

    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        files: [makeFile({ name: 'decision.pdf', type: 'application/pdf' })],
        form: vacanceForm({ reason: 'AUTRE', reasonDetail: 'Détachement', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });

    expect(await listed()).toMatchObject({
      status: {
        detail: 'Depuis le 05/01/2026',
        hint: 'Détachement',
        id: 'VACANT',
        label: 'Vacant',
        reason: { id: 'AUTRE', label: 'Autre motif' },
      },
    });
    const { data: found } = await agent.veilleDesPostes.findVacancePoste({ path, throwOnError: true });
    expect(found.status).toEqual({
      detail: 'Depuis le 05/01/2026',
      hint: 'Détachement',
      id: 'VACANT',
      label: 'Vacant',
      reason: { id: 'AUTRE', label: 'Autre motif' },
    });
    expect(found.vacance).toEqual({
      attachments: [expect.objectContaining({ name: 'decision.pdf' })],
      reason: { id: 'AUTRE', label: 'Autre' },
      reasonDetail: 'Détachement',
      startDate: { day: 5, month: 1, year: 2026 },
      updatedAt: expect.any(String),
      updatedBy: expect.objectContaining({ id: expect.any(String) }),
    });

    await agent.veilleDesPostes.withdrawVacancePoste({ path, throwOnError: true });

    expect((await listed()).status).toEqual({
      detail: null,
      hint: null,
      id: 'MAY_BECOME_VACANT',
      label: 'Susceptible de devenir vacant',
      reason: null,
    });
  });

  test('should show a membre only the reason and the date of a vacance in the three tables and the comment without its author', async ({
    agent,
    expect,
    membre,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const postes = [
      { fonction: seed.fonctions.C, grade: 'G3sup' as const, juridiction: seed.juridictions['CC  PARIS'] },
      { fonction: seed.fonctions.P, grade: 'G3' as const, juridiction: seed.juridictions['TJ  NARBONNE'] },
      { fonction: seed.fonctions.PP, grade: 'G3sup' as const, juridiction: seed.juridictions['CA  TOULOUSE'] },
    ];
    await sessions.createOne({
      candidates: postes.map((poste) => ({
        birthDate: YOUNG_BIRTH_DATE,
        firstName: 'ZOE',
        installationDate: lolfiDateIn(TWO_YEARS_AGO),
        lastName,
        poste,
        targetPoste: poste,
      })),
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });
    const listMagistrats = async () => {
      const search = { query: { search: lastName }, throwOnError: true } as const;
      const tables = await Promise.all([
        membre.veilleDesPostes.listMagistratsCourDeCassation(search),
        membre.veilleDesPostes.listPresidentsTribunalJudiciaire(search),
        membre.veilleDesPostes.listPremiersPresidentsCourDAppel(search),
      ]);
      return tables.map(({ data }) => data.items);
    };
    const paths = (await listMagistrats()).map(([magistrat]) => vacancePathOf(magistrat!));
    for (const path of paths)
      await agent.veilleDesPostes.declareVacancePoste({
        body: {
          files: [makeFile({ name: 'decision.pdf', type: 'application/pdf' })],
          form: vacanceForm({ reason: 'AUTRE', reasonDetail: 'Détachement', startDate: '2026-01-05' }),
        },
        path,
        throwOnError: true,
      });
    const path = paths[0]!;
    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Souhaite partir en 2027' },
      path,
      throwOnError: true,
    });

    const listed = await listMagistrats();
    const { data: found } = await membre.veilleDesPostes.findVacancePoste({ path, throwOnError: true });
    const { data: commented } = await membre.veilleDesPostes.findPosteComment({ path, throwOnError: true });

    const vacantStatus = {
      detail: 'Depuis le 05/01/2026',
      hint: null,
      reason: expect.objectContaining({ id: 'AUTRE' }),
    };
    expect({
      comment: commented,
      found: { status: found.status, vacance: found.vacance },
      listed: listed.map((magistrats) => magistrats.map(({ status }) => status)),
    }).toEqual({
      comment: { comment: 'Souhaite partir en 2027', lastChange: null, maxLength: expect.any(Number) },
      found: { status: expect.objectContaining(vacantStatus), vacance: null },
      listed: [
        [expect.objectContaining(vacantStatus)],
        [expect.objectContaining(vacantStatus)],
        [expect.objectContaining(vacantStatus)],
      ],
    });
  });

  test('should filter a vacance declared in eight months within the next twelve months', async ({
    agent,
    expect,
    heldPosteOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  GRASSE'],
    };
    const { propositions } = await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          poste: president,
          targetPoste: president,
        },
      ],
      // a session beyond twelve months gives the proposition no deadline: only the vacance answers the filter
      createdAt: lolfiDateIn({ months: 0, years: 2 }),
      name: `Transparence ${lastName}`,
    });
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        form: vacanceForm({
          reason: 'MUTATION',
          startDate: isoDate(dateOnlyIn({ months: 8, years: 0 })),
        }),
      },
      path: await heldPosteOf(propositions[0]!.magistratId),
      throwOnError: true,
    });
    const listedWithin = async (deadline: 'WITHIN_SIX_MONTHS' | 'WITHIN_TWELVE_MONTHS') => {
      const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
        query: { deadlines: [deadline], search: lastName },
        throwOnError: true,
      });
      return data.items.map(({ magistrat }) => magistrat?.id);
    };

    expect(await listedWithin('WITHIN_TWELVE_MONTHS')).toEqual([propositions[0]!.magistratId]);
    expect(await listedWithin('WITHIN_SIX_MONTHS')).toEqual([]);
  });

  test('should keep the vacance of a president who left until a successor of another grade heads the juridiction', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      installationDate: lolfiDateIn(TWO_YEARS_AGO),
      lastName,
    };
    const carcassonne = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  CARCASSONNE'],
    };
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3' as const,
      juridiction: seed.juridictions['CA  LYON'],
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
        query: { search: `Carcassonne ${lastName}` },
        throwOnError: true,
      });
      return data.items;
    };
    await lolfi.ingest([
      {
        candidates: [{ ...president, poste: carcassonne, targetPoste: conseiller }],
        createdAt: '22/04/2026',
      },
    ]);
    const path = vacancePathOf((await listed())[0]!);
    const fileName = `${lastName}.pdf`;
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        files: [makeFile({ name: fileName, type: 'application/pdf' })],
        form: vacanceForm({ reason: 'RETRAITE', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });

    await lolfi.ingest([
      { candidates: [{ ...president, poste: conseiller, targetPoste: conseiller }], createdAt: '22/04/2026' },
    ]);

    const status = {
      detail: 'Depuis le 05/01/2026',
      hint: null,
      id: 'VACANT',
      label: 'Vacant',
      reason: { id: 'RETRAITE', label: 'Retraite' },
    };
    expect(await listed()).toEqual([
      expect.objectContaining({
        alerts: [],
        installationDate: null,
        juridiction: expect.objectContaining({ id: 'TJ  CARCASSONNE' }),
        magistrat: expect.objectContaining({
          id: path.magistratId,
          name: `${lastName} Zoe`,
          posteId: path.posteId,
        }),
        status,
      }),
    ]);
    const { data: kept } = await agent.veilleDesPostes.findVacancePoste({ path, throwOnError: true });
    expect(kept).toMatchObject({
      alerts: [],
      status,
      vacance: { attachments: [{ name: fileName }] },
      withdrawalEffect: 'JURIDICTION_VACATED',
    });

    await lolfi.ingest([
      {
        candidates: [
          {
            ...president,
            firstName: 'BRUNO',
            id: crypto.randomInt(1e6, 1e7),
            poste: { ...carcassonne, grade: 'G2' },
            targetPoste: conseiller,
          },
        ],
        createdAt: '22/04/2026',
      },
    ]);

    expect(await listed()).toEqual([
      expect.objectContaining({
        magistrat: expect.objectContaining({ name: `${lastName} Bruno` }),
        status: expect.objectContaining({ reason: null }),
      }),
    ]);
    const gone = await agent.veilleDesPostes.findVacancePoste({ path });
    expect(gone.response?.status).toBe(404);
    // the API no longer reaches the attachment, stored or not
    await expect.poll(() => sql`select id from files_context.files where name = ${fileName}`).toHaveLength(0);
  });

  test('should drop the vacance and the attachment of a president who left once LOLFI removes the juridiction', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const foix = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  FOIX'],
    };
    const elsewhere = { ...foix, fonction: seed.fonctions.C, juridiction: seed.juridictions['CA  LYON'] };
    const president = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      targetPoste: elsewhere,
    };
    await lolfi.ingest([{ candidates: [{ ...president, poste: foix }], createdAt: '22/04/2026' }]);
    const { data: presidents } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { search: lastName },
      throwOnError: true,
    });
    const path = vacancePathOf(presidents.items[0]!);
    const fileName = `${lastName}.pdf`;
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        files: [makeFile({ name: fileName, type: 'application/pdf' })],
        form: vacanceForm({ reason: 'RETRAITE', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });
    // the generated archives never remove a juridiction
    await sql`
      update data_administration_context.juridictions set date_suppression = '2026-01-01'
      where codejur = ${foix.juridiction.id}
    `;

    await lolfi.ingest([{ candidates: [{ ...president, poste: elsewhere }], createdAt: '22/04/2026' }]);

    const vacance = await agent.veilleDesPostes.findVacancePoste({ path });
    expect(vacance.response?.status).toBe(404);
    // the API no longer reaches the attachment, stored or not
    await expect.poll(() => sql`select id from files_context.files where name = ${fileName}`).toHaveLength(0);
  });

  test('should keep the vacance and the comment of a conseiller who left the Cour de cassation until the reset', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CC  PARIS'],
    };
    const elsewhere = { ...conseiller, grade: 'G3' as const, juridiction: seed.juridictions['CA  LYON'] };
    const zoe = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      installationDate: lolfiDateIn(TWO_YEARS_AGO),
      lastName,
      targetPoste: elsewhere,
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items;
    };
    const commentOf = async (path: { magistratId: string; posteId: number }) => {
      const { data } = await agent.veilleDesPostes.findPosteComment({ path, throwOnError: true });
      return data.comment;
    };
    await lolfi.ingest([{ candidates: [{ ...zoe, poste: conseiller }], createdAt: '22/04/2026' }]);
    const path = vacancePathOf((await listed())[0]!);
    const fileName = `${lastName}.pdf`;
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        files: [makeFile({ name: fileName, type: 'application/pdf' })],
        form: vacanceForm({ reason: 'RETRAITE', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });
    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Pot de départ à prévoir' },
      path,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...zoe, poste: elsewhere }], createdAt: '22/04/2026' }]);

    const kept = expect.objectContaining({
      alerts: [],
      installationDate: null,
      magistrat: expect.objectContaining({ name: `${lastName} Zoe`, posteId: path.posteId }),
      status: expect.objectContaining({ id: 'VACANT', reason: { id: 'RETRAITE', label: 'Retraite' } }),
    });
    expect(await listed()).toEqual([kept]);
    const { data: found } = await agent.veilleDesPostes.findVacancePoste({ path, throwOnError: true });
    expect(found).toMatchObject({
      vacance: { attachments: [{ name: fileName }] },
      withdrawalEffect: 'MAGISTRAT_REMOVED',
    });
    expect(await commentOf(path)).toBe('Pot de départ à prévoir');
    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Remplacement en mars' },
      path,
      throwOnError: true,
    });

    // LOLFI does not tell who replaces whom on a shared poste
    const bruno = { ...zoe, firstName: 'BRUNO', id: crypto.randomInt(1e6, 1e7), poste: conseiller };
    await lolfi.ingest([{ candidates: [bruno], createdAt: '22/04/2026' }]);

    const ofBruno = expect.objectContaining({
      magistrat: expect.objectContaining({ name: `${lastName} Bruno` }),
      status: expect.objectContaining({ reason: null }),
    });
    expect(await listed()).toEqual([ofBruno, kept]);
    expect(await commentOf(path)).toBe('Remplacement en mars');

    await agent.veilleDesPostes.withdrawVacancePoste({ path, throwOnError: true });

    expect(await listed()).toEqual([ofBruno]);
    const comment = await agent.veilleDesPostes.findPosteComment({ path });
    expect(comment.response?.status).toBe(404);
    await expect
      .poll(
        () => sql`select 1 from appels_a_candidatures_context.poste_comment where magistrat_id = ${path.magistratId}`,
      )
      .toHaveLength(0);
    await expect.poll(() => sql`select id from files_context.files where name = ${fileName}`).toHaveLength(0);
  });

  test('should keep the vacance of a premier président of the Cour de cassation until their successor', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const premierPresident = {
      fonction: seed.fonctions.PP,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CC  PARIS'],
    };
    const elsewhere = {
      ...premierPresident,
      fonction: seed.fonctions.C,
      juridiction: seed.juridictions['CA  LYON'],
    };
    const zoe = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      targetPoste: elsewhere,
    };
    const shown = async () => {
      const { data } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
        query: { fonctions: ['PREMIER_PRESIDENT'], search: lastName },
        throwOnError: true,
      });
      return data.items.map(({ magistrat, status }) => [magistrat.name, status.id, status.reason?.id ?? null]);
    };
    await lolfi.ingest([{ candidates: [{ ...zoe, poste: premierPresident }], createdAt: '22/04/2026' }]);
    const { data: magistrats } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
      query: { search: lastName },
      throwOnError: true,
    });
    const path = vacancePathOf(magistrats.items[0]!);
    // they leave before the declared date: the poste is vacant all the same
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        form: vacanceForm({ reason: 'RETRAITE', startDate: isoDate(dateOnlyIn({ months: 8, years: 0 })) }),
      },
      path,
      throwOnError: true,
    });
    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Pot de départ à prévoir' },
      path,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...zoe, poste: elsewhere }], createdAt: '22/04/2026' }]);
    expect(await shown()).toEqual([[`${lastName} Zoe`, 'VACANT', 'RETRAITE']]);

    const bruno = { ...zoe, firstName: 'BRUNO', id: crypto.randomInt(1e6, 1e7), poste: premierPresident };
    await lolfi.ingest([{ candidates: [bruno], createdAt: '22/04/2026' }]);

    // their status follows their proposition, which the sessions of other tests can change
    expect(await shown()).toEqual([[`${lastName} Bruno`, expect.any(String), null]]);
    const vacance = await agent.veilleDesPostes.findVacancePoste({ path });
    expect(vacance.response?.status).toBe(404);
    // the API no longer reaches the comment, stored or not
    await expect
      .poll(
        () => sql`select 1 from appels_a_candidatures_context.poste_comment where magistrat_id = ${path.magistratId}`,
      )
      .toHaveLength(0);
  });

  test('should tell apart the two fonctions of a magistrat promoted within the Cour de cassation', async ({
    agent,
    expect,
    lolfi,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CC  PARIS'],
    };
    const presidentDeChambre = { ...conseiller, fonction: seed.fonctions.PC };
    const magistrat = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      targetPoste: presidentDeChambre,
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items;
    };
    const commentAndReasonByPoste = async () =>
      (await listed()).map(({ magistrat: { commentPreview, posteId }, status }) => [
        posteId,
        commentPreview?.text ?? null,
        status.reason?.id ?? null,
      ]);
    await lolfi.ingest([{ candidates: [{ ...magistrat, poste: conseiller }], createdAt: '22/04/2026' }]);
    const former = vacancePathOf((await listed())[0]!);
    await agent.veilleDesPostes.declareVacancePoste({
      body: { form: vacanceForm({ reason: 'MUTATION', startDate: '2026-01-05' }) },
      path: former,
      throwOnError: true,
    });
    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Comme conseillère' },
      path: former,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...magistrat, poste: presidentDeChambre }], createdAt: '22/04/2026' }]);
    const current = vacancePathOf((await listed())[0]!);
    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Comme présidente' },
      path: current,
      throwOnError: true,
    });

    expect(await commentAndReasonByPoste()).toEqual([
      [current.posteId, 'Comme présidente', null],
      [former.posteId, 'Comme conseillère', 'MUTATION'],
    ]);

    await agent.veilleDesPostes.withdrawVacancePoste({ path: former, throwOnError: true });

    expect(await commentAndReasonByPoste()).toEqual([[current.posteId, 'Comme présidente', null]]);
  });

  test('should delete the comment of a magistrat who left the Cour de cassation without a declared vacance', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CC  PARIS'],
    };
    const elsewhere = { ...conseiller, grade: 'G3' as const, juridiction: seed.juridictions['CA  LYON'] };
    const magistrat = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      targetPoste: elsewhere,
    };
    await lolfi.ingest([{ candidates: [{ ...magistrat, poste: conseiller }], createdAt: '22/04/2026' }]);
    const { data: magistrats } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
      query: { search: lastName },
      throwOnError: true,
    });
    const path = vacancePathOf(magistrats.items[0]!);
    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Souhaite partir en 2027' },
      path,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...magistrat, poste: elsewhere }], createdAt: '22/04/2026' }]);

    const comment = await agent.veilleDesPostes.findPosteComment({ path });
    expect(comment.response?.status).toBe(404);
    // the API no longer reaches the comment, stored or not
    await expect
      .poll(
        () => sql`select 1 from appels_a_candidatures_context.poste_comment where magistrat_id = ${path.magistratId}`,
      )
      .toHaveLength(0);
  });

  test('should keep the comment of a magistrat a failed import moved by mistake when the vacance of another is reset', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CC  PARIS'],
    };
    const elsewhere = { ...conseiller, grade: 'G3' as const, juridiction: seed.juridictions['CA  LYON'] };
    const [bruno, zoe] = ['BRUNO', 'ZOE'].map((firstName) => ({
      birthDate: YOUNG_BIRTH_DATE,
      firstName,
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      poste: conseiller,
      targetPoste: elsewhere,
    }));
    await lolfi.ingest([{ candidates: [bruno!, zoe!], createdAt: '22/04/2026' }]);
    const { data: magistrats } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
      query: { search: lastName },
      throwOnError: true,
    });
    const [ofBruno, ofZoe] = magistrats.items.map(vacancePathOf);
    await agent.veilleDesPostes.declareVacancePoste({
      body: { form: vacanceForm({ reason: 'RETRAITE', startDate: '2026-01-05' }) },
      path: ofBruno!,
      throwOnError: true,
    });
    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Souhaite partir en 2027' },
      path: ofZoe!,
      throwOnError: true,
    });

    // the magistrats are saved before the wishes, whose invalid line fails the import
    const failed = await lolfi.ingest([
      { candidates: [bruno!, { ...zoe!, desiderataId: 0, poste: elsewhere }], createdAt: '22/04/2026' },
    ]);
    expect(failed.status).toBe('FAILED');
    const moved = await agent.veilleDesPostes.findPosteComment({ path: ofZoe! });
    expect(moved.response?.status).toBe(404);
    await agent.veilleDesPostes.withdrawVacancePoste({ path: ofBruno!, throwOnError: true });

    // written as the corrected import would: the archives of the tests draw another number for each poste
    await sql`
      update data_administration_context.magistrat
      set current_poste_id = ${String(ofZoe!.posteId)}
      where id = ${ofZoe!.magistratId}
    `;
    const { data: kept } = await agent.veilleDesPostes.findPosteComment({ path: ofZoe!, throwOnError: true });
    expect(kept.comment).toBe('Souhaite partir en 2027');
  });

  test('should edit the vacance of a premier président who left, open its attachment, then reset it', async ({
    agent,
    expect,
    lolfi,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const premierPresident = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      installationDate: lolfiDateIn(TWO_YEARS_AGO),
      lastName,
    };
    const dijon = {
      fonction: seed.fonctions.PP,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CA  DIJON'],
    };
    const conseiller = { ...dijon, fonction: seed.fonctions.C, juridiction: seed.juridictions['CA  LYON'] };
    const listed = async (search: string) => {
      const { data } = await agent.veilleDesPostes.listPremiersPresidentsCourDAppel({
        query: { search },
        throwOnError: true,
      });
      return data.items;
    };
    await lolfi.ingest([
      {
        candidates: [{ ...premierPresident, poste: dijon, targetPoste: conseiller }],
        createdAt: '22/04/2026',
      },
    ]);
    const path = vacancePathOf((await listed(lastName))[0]!);
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        files: [makeFile({ name: 'arrete.pdf', type: 'application/pdf' })],
        form: vacanceForm({ reason: 'RETRAITE', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });
    await lolfi.ingest([
      {
        candidates: [{ ...premierPresident, poste: conseiller, targetPoste: conseiller }],
        createdAt: '22/04/2026',
      },
    ]);

    const startDate = dateOnlyIn({ months: 8, years: 0 });
    await agent.veilleDesPostes.declareVacancePoste({
      body: { form: vacanceForm({ reason: 'MUTATION', startDate: isoDate(startDate) }) },
      path,
      throwOnError: true,
    });

    // LOLFI recorded the departure before the date declared: the juridiction is vacant all the same
    expect(await listed(lastName)).toEqual([
      expect.objectContaining({
        alerts: [],
        installationDate: null,
        juridiction: expect.objectContaining({ id: 'CA  DIJON' }),
        magistrat: expect.objectContaining({ id: path.magistratId, posteId: path.posteId }),
        status: expect.objectContaining({
          detail: expect.stringContaining('À compter du'),
          id: 'VACANT',
          reason: { id: 'MUTATION', label: 'Mutation' },
        }),
      }),
    ]);
    const { data: found } = await agent.veilleDesPostes.findVacancePoste({ path, throwOnError: true });
    expect(found.vacance).toMatchObject({ reason: { id: 'MUTATION' }, startDate });
    const { data: opened } = await agent.veilleDesPostes.openVacancePosteAttachment({
      path: { ...path, fileId: found.vacance!.attachments[0]!.id },
      throwOnError: true,
    });
    expect(opened.name).toBe('arrete.pdf');

    await agent.veilleDesPostes.withdrawVacancePoste({ path, throwOnError: true });

    expect(await listed('Dijon')).toEqual([
      expect.objectContaining({
        magistrat: null,
        status: { detail: null, hint: null, id: 'VACANT', label: 'Vacant', reason: null },
      }),
    ]);
    const declaredAgain = await agent.veilleDesPostes.declareVacancePoste({
      body: { form: vacanceForm({ reason: 'RETRAITE', startDate: '2026-01-05' }) },
      path,
    });
    expect(declaredAgain.response?.status).toBe(404);
  });

  test('should tell apart the vacance a president left on their former juridiction from the one of their new juridiction', async ({
    agent,
    expect,
    lolfi,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      installationDate: lolfiDateIn(TWO_YEARS_AGO),
      lastName,
    };
    const perpignan = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  PERPIGNAN'],
    };
    const rodez = { ...perpignan, juridiction: seed.juridictions['TJ  RODEZ'] };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items;
    };
    const reasonsByJuridiction = async () =>
      (await listed()).map(({ juridiction, status }) => [juridiction.id, status.reason?.id]);
    await lolfi.ingest([
      { candidates: [{ ...president, poste: perpignan, targetPoste: rodez }], createdAt: '22/04/2026' },
    ]);
    const former = vacancePathOf((await listed())[0]!);
    // a date to come: only the departure from Perpignan makes it vacant
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        form: vacanceForm({ reason: 'MUTATION', startDate: isoDate(dateOnlyIn({ months: 8, years: 0 })) }),
      },
      path: former,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...president, poste: rodez, targetPoste: rodez }], createdAt: '22/04/2026' }]);

    const { data: left } = await agent.veilleDesPostes.findVacancePoste({ path: former, throwOnError: true });
    expect(left).toMatchObject({ alerts: [], status: { id: 'VACANT', reason: { id: 'MUTATION' } } });
    const rows = await listed();
    expect(rows).toEqual([
      expect.objectContaining({
        alerts: [],
        installationDate: null,
        juridiction: expect.objectContaining({ id: 'TJ  PERPIGNAN' }),
        status: expect.objectContaining({ id: 'VACANT', reason: { id: 'MUTATION', label: 'Mutation' } }),
      }),
      expect.objectContaining({
        installationDate: dateOnlyIn(TWO_YEARS_AGO),
        juridiction: expect.objectContaining({ id: 'TJ  RODEZ' }),
        status: expect.objectContaining({ reason: null }),
      }),
    ]);
    const current = vacancePathOf(rows[1]!);
    expect(current.magistratId).toBe(former.magistratId);

    await agent.veilleDesPostes.declareVacancePoste({
      body: { form: vacanceForm({ reason: 'RETRAITE', startDate: '2026-02-05' }) },
      path: current,
      throwOnError: true,
    });
    expect(await reasonsByJuridiction()).toEqual([
      ['TJ  PERPIGNAN', 'MUTATION'],
      ['TJ  RODEZ', 'RETRAITE'],
    ]);

    await agent.veilleDesPostes.withdrawVacancePoste({ path: former, throwOnError: true });
    expect(await reasonsByJuridiction()).toEqual([['TJ  RODEZ', 'RETRAITE']]);
  });

  test('should show the vacance of the latest nominated of two presidents, then the latest they left', async ({
    agent,
    expect,
    lolfi,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const albi = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  ALBI'],
    };
    const conseiller = { ...albi, fonction: seed.fonctions.C, juridiction: seed.juridictions['CA  LYON'] };
    const aline = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ALINE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      nominationDate: '01/09/2020',
      targetPoste: conseiller,
    };
    const bruno = {
      ...aline,
      firstName: 'BRUNO',
      id: crypto.randomInt(1e6, 1e7),
      nominationDate: '01/09/2024',
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
        query: { search: 'Albi' },
        throwOnError: true,
      });
      return data.items;
    };
    const shown = async () =>
      (await listed()).map(({ magistrat, status }) => [magistrat?.name, status.reason?.id ?? null]);
    const declare = async (reason: DeclareVacancePosteDto['form']['reason'], startDate: string) => {
      const path = vacancePathOf((await listed())[0]!);
      await agent.veilleDesPostes.declareVacancePoste({
        body: { form: vacanceForm({ reason, startDate }) },
        path,
        throwOnError: true,
      });
      return path;
    };
    await lolfi.ingest([{ candidates: [{ ...aline, poste: albi }], createdAt: '22/04/2026' }]);
    const ofAline = await declare('RETRAITE', '2026-03-05');
    await lolfi.ingest([
      {
        candidates: [
          { ...aline, poste: albi },
          { ...bruno, poste: albi },
        ],
        createdAt: '22/04/2026',
      },
    ]);

    // both are in poste: the vacance of Aline is kept without showing on the row of Bruno
    expect(await shown()).toEqual([[`${lastName} Bruno`, null]]);
    await declare('MUTATION', '2026-01-05');
    expect(await shown()).toEqual([[`${lastName} Bruno`, 'MUTATION']]);

    await lolfi.ingest([
      {
        candidates: [
          { ...aline, poste: conseiller },
          { ...bruno, poste: conseiller },
        ],
        createdAt: '22/04/2026',
      },
    ]);

    expect(await shown()).toEqual([[`${lastName} Aline`, 'RETRAITE']]);
    await agent.veilleDesPostes.withdrawVacancePoste({ path: ofAline, throwOnError: true });
    expect(await shown()).toEqual([[`${lastName} Bruno`, 'MUTATION']]);
  });

  test('should keep the vacance of a president LOLFI puts on another poste of their juridiction', async ({
    agent,
    expect,
    lolfi,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      installationDate: lolfiDateIn(TWO_YEARS_AGO),
      lastName,
    };
    const nimes = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  NIMES'],
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items;
    };
    await lolfi.ingest([{ candidates: [{ ...president, poste: nimes, targetPoste: nimes }], createdAt: '22/04/2026' }]);
    const path = vacancePathOf((await listed())[0]!);
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        form: vacanceForm({ reason: 'MUTATION', startDate: isoDate(dateOnlyIn({ months: 8, years: 0 })) }),
      },
      path,
      throwOnError: true,
    });

    const promoted = { ...nimes, grade: 'G3sup' as const };
    await lolfi.ingest([
      { candidates: [{ ...president, poste: promoted, targetPoste: promoted }], createdAt: '22/04/2026' },
    ]);

    // still in poste: only likely to become vacant until the date declared
    const status = expect.objectContaining({
      id: 'MAY_BECOME_VACANT',
      reason: { id: 'MUTATION', label: 'Mutation' },
    });
    const rows = await listed();
    expect(rows).toEqual([expect.objectContaining({ installationDate: dateOnlyIn(TWO_YEARS_AGO), status })]);
    expect(vacancePathOf(rows[0]!)).toEqual(path);
    const { data: found } = await agent.veilleDesPostes.findVacancePoste({ path, throwOnError: true });
    expect(found).toMatchObject({
      status,
      vacance: { reason: { id: 'MUTATION' } },
      withdrawalEffect: 'STATUS_RECOMPUTED',
    });

    await agent.veilleDesPostes.withdrawVacancePoste({ path, throwOnError: true });

    // the side panel still designates the former poste
    const { data: reset } = await agent.veilleDesPostes.findVacancePoste({ path, throwOnError: true });
    expect(reset).toMatchObject({ status: { reason: null }, vacance: null });
    // occupied or not according to its alerts, which the import computes after it reads as succeeded
    expect(reset.status.id).not.toBe('VACANT');
    await agent.veilleDesPostes.declareVacancePoste({
      body: { form: vacanceForm({ reason: 'RETRAITE', startDate: '2026-01-05' }) },
      path,
      throwOnError: true,
    });
    expect(await listed()).toEqual([
      expect.objectContaining({
        status: expect.objectContaining({ id: 'VACANT', reason: { id: 'RETRAITE', label: 'Retraite' } }),
      }),
    ]);
  });

  test("should find a cour d'appel by its ressort and its premier président", async ({ agent, expect, sessions }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const premierPresident = {
      fonction: seed.fonctions.PP,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          poste: premierPresident,
          targetPoste: premierPresident,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listPremiersPresidentsCourDAppel({
      query: { search: `Lyon ${lastName}` },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      {
        alerts: [
          expect.objectContaining({ id: 'PROPOSED_IN_SESSION', shortLabel: 'Proposé en session du 22/04/2026' }),
        ],
        // other scenarios send candidatures to the premier président of Lyon
        candidatureCount: expect.any(Number),
        commentPreview: null,
        installationDate: dateOnlyIn(TWO_YEARS_AGO),
        juridiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
        magistrat: {
          id: expect.any(String),
          name: `${lastName} Zoe`,
          posteId: expect.any(Number),
          title: expect.any(String),
        },
        status: {
          detail: null,
          hint: null,
          id: 'MAY_BECOME_VACANT',
          label: 'Susceptible de devenir vacant',
          reason: null,
        },
      },
    ]);
  });

  test('should find a tribunal judiciaire by its ressort and its president, and count it in its ressort', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  GRASSE'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          poste: president,
          targetPoste: president,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { ressorts: ['CA  AIX EN PROVENCE'], search: `Aix-en-Provence ${lastName}` },
      throwOnError: true,
    });

    expect(data.ressorts.filter(({ count }) => count > 0)).toEqual([
      { count: 1, id: 'CA  AIX EN PROVENCE', label: expect.any(String) },
    ]);

    expect(data.items).toEqual([
      {
        alerts: [
          expect.objectContaining({ id: 'PROPOSED_IN_SESSION', shortLabel: 'Proposé en session du 22/04/2026' }),
        ],
        // other scenarios send candidatures to the president of Grasse
        candidatureCount: expect.any(Number),
        commentPreview: null,
        installationDate: dateOnlyIn(TWO_YEARS_AGO),
        juridiction: { id: 'TJ  GRASSE', label: 'Tribunal judiciaire de Grasse' },
        magistrat: {
          id: expect.any(String),
          name: `${lastName} Zoe`,
          posteId: expect.any(Number),
          title: expect.any(String),
        },
        // the archive of the test labels a cour d'appel only met as a ressort with its code
        ressort: { id: 'CA  AIX EN PROVENCE', label: expect.any(String) },
        status: {
          detail: null,
          hint: null,
          id: 'MAY_BECOME_VACANT',
          label: 'Susceptible de devenir vacant',
          reason: null,
        },
      },
    ]);

    const { data: otherRessort } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { ressorts: ['CA  LYON'], search: lastName },
      throwOnError: true,
    });

    expect(otherRessort.items).toEqual([]);
  });

  test('should give the president of a juridiction the comment of their juridiction', async ({
    agent,
    expect,
    heldPosteOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  TOULON'],
    };
    const { propositions } = await sessions.createOne({
      candidates: [
        { birthDate: YOUNG_BIRTH_DATE, firstName: 'ZOE', lastName, poste: president, targetPoste: president },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });
    await agent.veilleDesPostes.writeJuridictionComment({
      body: { comment: `Intérim ${lastName}` },
      path: { juridictionId: 'TJ  TOULON' },
      throwOnError: true,
    });

    const { data } = await agent.veilleDesPostes.findPosteComment({
      path: await heldPosteOf(propositions[0]!.magistratId),
      throwOnError: true,
    });

    expect(data.comment).toBe(`Intérim ${lastName}`);
  });

  test('should keep the comment of a juridiction when LOLFI moves its president', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const narbonne = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  NARBONNE'],
    };
    const beziers = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  BEZIERS'],
    };
    const magistrat = { birthDate: YOUNG_BIRTH_DATE, firstName: 'ZOE', lastName };
    await sessions.createOne({
      candidates: [{ ...magistrat, poste: narbonne, targetPoste: narbonne }],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName} à Narbonne`,
    });
    await agent.veilleDesPostes.writeJuridictionComment({
      body: { comment: `Successeur pressenti ${lastName}` },
      path: { juridictionId: 'TJ  NARBONNE' },
      throwOnError: true,
    });

    await sessions.createOne({
      candidates: [{ ...magistrat, poste: beziers, targetPoste: beziers }],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName} à Béziers`,
    });

    const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { search: 'Narbonne' },
      throwOnError: true,
    });
    // no other test names a president of Narbonne: the juridiction is left without one
    expect(data.items).toEqual([
      expect.objectContaining({
        commentPreview: { isCut: false, text: `Successeur pressenti ${lastName}` },
        juridiction: expect.objectContaining({ id: 'TJ  NARBONNE' }),
        magistrat: null,
      }),
    ]);
  });

  test('should leave out the favorable proposition of a magistrat LOLFI already put on the poste it targets', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
    registerUser,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const grasse = { fonction: seed.fonctions.P, grade: 'G3' as const, juridiction: seed.juridictions['TJ  GRASSE'] };
    const session = await sessions.createOne(
      {
        candidates: [
          {
            birthDate: YOUNG_BIRTH_DATE,
            firstName: 'ZOE',
            installationDate: lolfiDateIn(TWO_YEARS_AGO),
            lastName,
            poste: grasse,
            targetPoste: grasse,
          },
        ],
        createdAt: '22/04/2026',
        name: `Transparence ${lastName}`,
      },
      { issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' }, rapporteurs: [membre['@user']!] },
    );
    await agent.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });
    const presidentDeSeanceId = await siegePresidentDeSeance({ admin, registerUser });
    await docs.procesVerbal(await docs.ordreDuJour(session, { presidentDeSeanceId }), {
      presidentDeSeanceId,
      status: 'VALIDATED',
    });

    const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { search: lastName },
      throwOnError: true,
    });

    expect(data.items).toEqual([expect.objectContaining({ alerts: [] })]);
  });

  test('should leave out the proposition of a magistrat once a validated procès-verbal gives it an unfavorable issue', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
    registerUser,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const grasse = { fonction: seed.fonctions.P, grade: 'G3' as const, juridiction: seed.juridictions['TJ  GRASSE'] };
    const lyon = { fonction: seed.fonctions.P, grade: 'G3' as const, juridiction: seed.juridictions['TJ  LYON'] };
    const magistrat = { birthDate: YOUNG_BIRTH_DATE, installationDate: lolfiDateIn(TWO_YEARS_AGO), lastName };
    const session = await sessions.createOne(
      {
        candidates: [
          { ...magistrat, firstName: 'ZOE', poste: grasse, targetPoste: grasse },
          { ...magistrat, firstName: 'BRUNO', poste: lyon, targetPoste: lyon },
        ],
        createdAt: '22/04/2026',
        name: `Transparence ${lastName}`,
      },
      {
        issue: { comment: 'Profil inadapté', value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' },
        rapporteurs: [membre['@user']!],
      },
    );
    await agent.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });
    const presidentDeSeanceId = await siegePresidentDeSeance({ admin, registerUser });
    const ordreDuJour = await docs.ordreDuJour(session, {
      presidentDeSeanceId,
      propositions: [session.propositions[0]!],
    });
    await docs.procesVerbal(ordreDuJour, { presidentDeSeanceId, status: 'VALIDATED' });

    const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { search: lastName },
      throwOnError: true,
    });

    // the other proposition keeps the session from being restituée as a whole
    expect(data.items).toEqual([
      expect.objectContaining({ alerts: [], juridiction: expect.objectContaining({ id: 'TJ  GRASSE' }) }),
      expect.objectContaining({
        alerts: [expect.objectContaining({ id: 'PROPOSED_IN_SESSION' })],
        juridiction: expect.objectContaining({ id: 'TJ  LYON' }),
      }),
    ]);
  });

  test('should list the president of a tribunal de première instance under the ressort of its TSA by city', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TPI SAINT PIERRE ET MIQUELON'],
    };
    const toulouse = { ...president, juridiction: seed.juridictions['TJ  TOULOUSE'] };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          civilite: 'MME',
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          poste: president,
          targetPoste: president,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'BRUNO',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          poste: toulouse,
          targetPoste: toulouse,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { search: lastName },
      throwOnError: true,
    });

    // by code "CA  TOULOUSE" would come before "TSA SAINT PIERRE ET MIQUELON"
    expect(
      data.ressorts.map(({ id }) => id).filter((id) => id === 'CA  TOULOUSE' || id === 'TSA SAINT PIERRE ET MIQUELON'),
    ).toEqual(['TSA SAINT PIERRE ET MIQUELON', 'CA  TOULOUSE']);
    expect(data.items).toEqual([
      expect.objectContaining({
        juridiction: {
          id: 'TPI SAINT PIERRE ET MIQUELON',
          label: 'Tribunal de première instance de Saint-Pierre et Miquelon',
        },
        magistrat: {
          id: expect.any(String),
          name: `${lastName} Zoe`,
          posteId: expect.any(Number),
          title: 'Présidente du tribunal de première instance de Saint-Pierre et Miquelon',
        },
        ressort: { id: 'TSA SAINT PIERRE ET MIQUELON', label: expect.any(String) },
      }),
      expect.objectContaining({ juridiction: { id: 'TJ  TOULOUSE', label: 'Tribunal judiciaire de Toulouse' } }),
    ]);
  });

  test("should list the president of a tribunal supérieur d'appel with the premiers présidents by city", async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TSA SAINT PIERRE ET MIQUELON'],
    };
    const toulouse = {
      fonction: seed.fonctions.PP,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CA  TOULOUSE'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          poste: president,
          targetPoste: president,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'BRUNO',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          poste: toulouse,
          targetPoste: toulouse,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listPremiersPresidentsCourDAppel({
      query: { search: lastName },
      throwOnError: true,
    });

    // by code "CA  TOULOUSE" would come before "TSA SAINT PIERRE ET MIQUELON"
    expect(data.items).toEqual([
      expect.objectContaining({
        juridiction: {
          id: 'TSA SAINT PIERRE ET MIQUELON',
          label: "Tribunal supérieur d'appel de Saint-Pierre et Miquelon",
        },
        magistrat: {
          id: expect.any(String),
          name: `${lastName} Zoe`,
          posteId: expect.any(Number),
          title: "Président du tribunal supérieur d'appel de Saint-Pierre et Miquelon",
        },
      }),
      expect.objectContaining({ juridiction: { id: 'CA  TOULOUSE', label: "Cour d'appel de Toulouse" } }),
    ]);
  });

  test("should list a cour d'appel without premier président as vacant", async ({ agent, expect, sessions }) => {
    const prosecutor = {
      fonction: seed.fonctions.PG,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CA  AMIENS'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName: 'MARTIN',
          poste: prosecutor,
          targetPoste: prosecutor,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listPremiersPresidentsCourDAppel({
      query: { limit: 100, statuses: ['VACANT'] },
      throwOnError: true,
    });

    expect(data.items).toContainEqual({
      alerts: [],
      candidatureCount: 0,
      commentPreview: null,
      installationDate: null,
      juridiction: { id: 'CA  AMIENS', label: "Cour d'appel d'Amiens" },
      magistrat: null,
      status: { detail: null, hint: null, id: 'VACANT', label: 'Vacant', reason: null },
    });
  });

  test("should filter a cour d'appel without premier président within the next six months", async ({
    agent,
    expect,
  }) => {
    const { data } = await agent.veilleDesPostes.listPremiersPresidentsCourDAppel({
      query: { deadlines: ['WITHIN_SIX_MONTHS'], search: 'Reims' },
      throwOnError: true,
    });

    // no test names a premier président of Reims
    expect(data.items).toEqual([
      expect.objectContaining({ juridiction: expect.objectContaining({ id: 'CA  REIMS' }), magistrat: null }),
    ]);
  });

  test('should list only the magistrats of the postes asked', async ({ agent, expect, sessions }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CC  PARIS'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName: `${lastName}A`,
          poste: conseiller,
          targetPoste: conseiller,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'CAMILLE',
          lastName: `${lastName}B`,
          poste: { ...conseiller, fonction: seed.fonctions.PC },
          targetPoste: conseiller,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
      query: { fonctions: ['PRESIDENT_DE_CHAMBRE'], search: lastName },
      throwOnError: true,
    });

    expect(data.items.map(({ magistrat }) => magistrat.name)).toEqual([`${lastName}B Camille`]);
    expect(data.totalCount).toBe(1);
    expect(data.fonctions.map(({ count, id }) => [id, count])).toEqual([
      ['PREMIER_PRESIDENT', 0],
      ['PRESIDENT_DE_CHAMBRE', 1],
      ['CONSEILLER', 1],
      ['CONSEILLER_REFERENDAIRE', 0],
      ['AUDITEUR_SECOND_GRADE', 0],
      ['AUDITEUR_PREMIER_GRADE', 0],
    ]);
  });

  test('should list the magistrats of the Cour de cassation by fonction, then by last name', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CC  PARIS'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName: `${lastName}B`,
          poste: conseiller,
          targetPoste: conseiller,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName: `${lastName}A`,
          poste: conseiller,
          targetPoste: conseiller,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'CAMILLE',
          lastName: `${lastName}D`,
          poste: { ...conseiller, fonction: seed.fonctions.PC },
          targetPoste: conseiller,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'BRUNO',
          lastName: `${lastName}C`,
          poste: { ...conseiller, fonction: seed.fonctions.P },
          targetPoste: conseiller,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
      query: { search: lastName },
      throwOnError: true,
    });

    expect(data.totalCount).toBe(3);
    expect(data.items).toEqual([
      {
        alerts: [
          expect.objectContaining({ id: 'PROPOSED_IN_SESSION', shortLabel: 'Proposé en session du 22/04/2026' }),
        ],
        installationDate: null,
        magistrat: {
          commentPreview: null,
          id: expect.any(String),
          name: `${lastName}D Camille`,
          posteId: expect.any(Number),
          title: expect.any(String),
        },
        service: { id: 'ORDINARY', label: 'Service ordinaire' },
        status: {
          detail: null,
          hint: null,
          id: 'MAY_BECOME_VACANT',
          label: 'Susceptible de devenir vacant',
          reason: null,
        },
      },
      {
        alerts: [
          expect.objectContaining({ id: 'PROPOSED_IN_SESSION', shortLabel: 'Proposé en session du 22/04/2026' }),
        ],
        installationDate: null,
        magistrat: {
          commentPreview: null,
          id: expect.any(String),
          name: `${lastName}A Aline`,
          posteId: expect.any(Number),
          title: expect.any(String),
        },
        service: { id: 'ORDINARY', label: 'Service ordinaire' },
        status: {
          detail: null,
          hint: null,
          id: 'MAY_BECOME_VACANT',
          label: 'Susceptible de devenir vacant',
          reason: null,
        },
      },
      {
        alerts: [
          expect.objectContaining({ id: 'PROPOSED_IN_SESSION', shortLabel: 'Proposé en session du 22/04/2026' }),
        ],
        installationDate: dateOnlyIn(TWO_YEARS_AGO),
        magistrat: {
          commentPreview: null,
          id: expect.any(String),
          name: `${lastName}B Zoe`,
          posteId: expect.any(Number),
          title: expect.any(String),
        },
        service: { id: 'ORDINARY', label: 'Service ordinaire' },
        status: {
          detail: null,
          hint: null,
          id: 'MAY_BECOME_VACANT',
          label: 'Susceptible de devenir vacant',
          reason: null,
        },
      },
    ]);
  });

  test('should name the magistrat of a proposition a validated procès-verbal gives a favorable issue', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
    registerUser,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const grasse = { fonction: seed.fonctions.P, grade: 'G3' as const, juridiction: seed.juridictions['TJ  GRASSE'] };
    const lyon = { fonction: seed.fonctions.P, grade: 'G3' as const, juridiction: seed.juridictions['TJ  LYON'] };
    const session = await sessions.createOne(
      {
        candidates: [
          {
            birthDate: YOUNG_BIRTH_DATE,
            civilite: 'MME',
            firstName: 'ZOE',
            installationDate: lolfiDateIn(TWO_YEARS_AGO),
            lastName,
            poste: grasse,
            targetPoste: lyon,
          },
        ],
        createdAt: '22/04/2026',
        name: `Transparence ${lastName}`,
      },
      { issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' }, rapporteurs: [membre['@user']!] },
    );
    await agent.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });
    const presidentDeSeanceId = await siegePresidentDeSeance({ admin, registerUser });
    await docs.procesVerbal(await docs.ordreDuJour(session, { presidentDeSeanceId }), {
      presidentDeSeanceId,
      status: 'VALIDATED',
    });

    const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { search: lastName },
      throwOnError: true,
    });

    // LOLFI has not put her on the poste of Lyon yet
    expect(data.items).toEqual([
      expect.objectContaining({
        alerts: [expect.objectContaining({ shortLabel: 'Nommée en session du 22/04/2026' })],
        juridiction: expect.objectContaining({ id: 'TJ  GRASSE' }),
      }),
    ]);
  });

  test('should not find the vacance nor the comment of a magistrat whose poste no table lists', async ({
    agent,
    expect,
    heldPosteOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  GRASSE'],
    };
    const { propositions } = await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName,
          poste: conseiller,
          targetPoste: conseiller,
        },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });

    const path = await heldPosteOf(propositions[0]!.magistratId);

    const vacance = await agent.veilleDesPostes.findVacancePoste({ path });
    const comment = await agent.veilleDesPostes.findPosteComment({ path });

    expect(vacance.response?.status).toBe(404);
    expect(comment.response?.status).toBe(404);
  });

  test('should open, rename and remove an attachment of a declared vacance', async ({
    agent,
    expect,
    heldPosteOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  GRASSE'],
    };
    const { propositions } = await sessions.createOne({
      candidates: [
        { birthDate: YOUNG_BIRTH_DATE, firstName: 'ZOE', lastName, poste: president, targetPoste: president },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });
    const path = await heldPosteOf(propositions[0]!.magistratId);
    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        files: [makeFile({ name: 'arrete.pdf', type: 'application/pdf' })],
        form: vacanceForm({ reason: 'RETRAITE', startDate: '2027-03-01' }),
      },
      path,
      throwOnError: true,
    });
    const attachments = async () => {
      const { data } = await agent.veilleDesPostes.findVacancePoste({ path, throwOnError: true });
      return data.vacance!.attachments;
    };
    const fileId = (await attachments())[0]!.id;

    const { data: opened } = await agent.veilleDesPostes.openVacancePosteAttachment({
      path: { ...path, fileId },
      throwOnError: true,
    });
    expect(opened).toEqual({ id: fileId, name: 'arrete.pdf', url: expect.any(String) });

    await agent.veilleDesPostes.renameVacancePosteAttachment({
      body: { name: 'Arrêté de mise à la retraite' },
      path: { ...path, fileId },
      throwOnError: true,
    });
    expect((await attachments()).map(({ name }) => name)).toEqual(['Arrêté de mise à la retraite.pdf']);

    await agent.veilleDesPostes.removeVacancePosteAttachment({
      path: { ...path, fileId },
      throwOnError: true,
    });
    expect(await attachments()).toEqual([]);
  });

  test("should show the comment of a cour d'appel and its vacance in its table", async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const premierPresident = {
      fonction: seed.fonctions.PP,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CA  MONTPELLIER'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          lastName,
          poste: premierPresident,
          targetPoste: premierPresident,
        },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listPremiersPresidentsCourDAppel({
        query: { search: `Montpellier ${lastName}` },
        throwOnError: true,
      });
      return data.items[0]!;
    };

    await agent.veilleDesPostes.declareVacancePoste({
      body: {
        form: vacanceForm({ reason: 'NOMINATION_TRANSPARENCE_GDS', startDate: '2026-01-05' }),
      },
      path: vacancePathOf(await listed()),
      throwOnError: true,
    });
    await agent.veilleDesPostes.writeJuridictionComment({
      body: { comment: `Souhaite partir en 2027 ${lastName}` },
      path: { juridictionId: 'CA  MONTPELLIER' },
      throwOnError: true,
    });

    expect(await listed()).toMatchObject({
      commentPreview: { isCut: false, text: `Souhaite partir en 2027 ${lastName}` },
      status: {
        detail: 'Depuis le 05/01/2026',
        id: 'VACANT',
        reason: { id: 'NOMINATION_TRANSPARENCE_GDS', label: 'Nomination transparence GDS' },
      },
    });
  });

  test('should show the comment of a magistrat of the Cour de cassation in its table', async ({
    agent,
    expect,
    heldPosteOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const conseiller = {
      fonction: seed.fonctions.C,
      grade: 'G3sup' as const,
      juridiction: seed.juridictions['CC  PARIS'],
    };
    const { propositions } = await sessions.createOne({
      candidates: [
        { birthDate: YOUNG_BIRTH_DATE, firstName: 'ZOE', lastName, poste: conseiller, targetPoste: conseiller },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });

    await agent.veilleDesPostes.writePosteComment({
      body: { comment: 'Souhaite partir en 2027' },
      path: await heldPosteOf(propositions[0]!.magistratId),
      throwOnError: true,
    });

    const { data } = await agent.veilleDesPostes.listMagistratsCourDeCassation({
      query: { search: lastName },
      throwOnError: true,
    });
    expect(data.items[0]!.magistrat.commentPreview).toEqual({ isCut: false, text: 'Souhaite partir en 2027' });
  });

  test('should warn of the retirement and of the seven years on the poste of a president', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      fonction: seed.fonctions.P,
      grade: 'G3' as const,
      juridiction: seed.juridictions['TJ  LYON'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: lolfiDateIn({ months: 4, years: -67 }),
          firstName: 'ZOE',
          installationDate: lolfiDateIn({ months: 3, years: -7 }),
          lastName: `${lastName}A`,
          poste: president,
          targetPoste: president,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName: `${lastName}B`,
          poste: { ...president, juridiction: seed.juridictions['TJ  BEZIERS'] },
          targetPoste: president,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { alerts: ['RETIREMENT'], search: lastName },
      throwOnError: true,
    });

    expect(data.items.map(({ alerts, magistrat }) => [magistrat?.name, alerts.map(({ id }) => id)])).toEqual([
      [`${lastName}A Zoe`, ['PROPOSED_IN_SESSION', 'SEVEN_YEARS_ON_POSTE', 'RETIREMENT']],
    ]);
    expect(data.alerts.find(({ id }) => id === 'RETIREMENT')?.count).toBe(1);
  });

  test('should write a comment on a juridiction, show it in the table, then erase it', async ({ agent, expect }) => {
    const path = { juridictionId: 'TJ  NARBONNE' };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
        query: { search: 'Narbonne' },
        throwOnError: true,
      });
      return data.items[0]!;
    };
    const write = (comment: string) =>
      agent.veilleDesPostes.writeJuridictionComment({ body: { comment }, path, throwOnError: true });

    await write('  Souhaite partir en 2027 ');

    const { data: found } = await agent.veilleDesPostes.findJuridictionComment({ path, throwOnError: true });
    expect(found).toMatchObject({
      comment: 'Souhaite partir en 2027',
      lastChange: { at: expect.any(String), by: expect.objectContaining({ id: expect.any(String) }) },
    });
    expect((await listed()).commentPreview).toEqual({ isCut: false, text: 'Souhaite partir en 2027' });

    await write('   ');

    const { data: erased } = await agent.veilleDesPostes.findJuridictionComment({ path, throwOnError: true });
    expect(erased).toMatchObject({ comment: null, lastChange: null });
    expect((await listed()).commentPreview).toBeNull();
  });

  test("should write a comment on a vacant cour d'appel", async ({ agent, expect }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');

    await agent.veilleDesPostes.writeJuridictionComment({
      body: { comment: `Poste à pourvoir ${lastName}` },
      path: { juridictionId: 'CA  REIMS' },
      throwOnError: true,
    });

    const { data } = await agent.veilleDesPostes.listPremiersPresidentsCourDAppel({
      query: { search: 'Reims' },
      throwOnError: true,
    });
    // no test names a premier président of Reims
    expect(data.items).toEqual([
      expect.objectContaining({
        commentPreview: { isCut: false, text: `Poste à pourvoir ${lastName}` },
        magistrat: null,
      }),
    ]);
  });

  test("should list the vivier of a cour d'appel from every appel, the latest deposits first and without the withdrawn candidatures", async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const dates = { deadline: '2100-01-15', publishedOn: '2020-01-06' };
    const specificAppelId = await publishedAppel({ ...dates, targetJuridictions: ['CA  REIMS'], type: 'SPECIFIC' });
    const generalAppelId = await publishedAppel({
      ...dates,
      targetJuridictionTypes: ['COUR_D_APPEL'],
      type: 'GENERAL',
    });
    const [zola, sand, martin] = await knownMagistrats(
      { firstName: 'EMILE', juridiction: 'CA  GRENOBLE', lastName: 'ZOLA' },
      { firstName: 'GEORGE', lastName: 'SAND' },
      { firstName: 'CLAIRE', lastName: 'MARTIN' },
    );
    const [specific, general, withdrawn] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    const reims = { target: { id: 'CA  REIMS' } };
    await sendCandidature({
      ...reims,
      appelACandidatures: { id: specificAppelId },
      candidatureId: specific,
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
    });
    await sendCandidature({
      ...reims,
      appelACandidatures: { id: generalAppelId },
      candidatureId: general,
      magistrat: { id: sand.id },
      submittedAt: '2026-12-05T10:00:00+01:00',
    });
    const martinDeposit = {
      ...reims,
      appelACandidatures: { id: specificAppelId },
      candidatureId: withdrawn,
      magistrat: { id: martin.id },
      submittedAt: '2026-12-07T10:00:00+01:00',
    };
    await sendCandidature(martinDeposit);
    await sendCandidature({ ...martinDeposit, changedAt: '2026-12-08T10:00:00+01:00', status: 'WITHDRAWN' });

    const { data } = await agent.veilleDesPostes.listVivierOfJuridiction({
      path: { juridictionId: 'CA  REIMS' },
      throwOnError: true,
    });

    const appelOf = (id: string, label: string) => ({
      deadline: { day: 15, month: 1, year: 2100 },
      id,
      label,
      publishedOn: { day: 6, month: 1, year: 2020 },
    });
    expect({
      candidatureCount: data.candidatureCount,
      items: data.items,
      poste: data.poste,
      totalCount: data.totalCount,
    }).toEqual({
      candidatureCount: 2,
      items: [
        {
          appel: appelOf(generalAppelId, 'Appel à candidatures général'),
          id: general,
          magistrat: {
            currentPoste: {
              fonction: { id: 'PR', label: 'Procureur de la République' },
              juridiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
            },
            grade: 'G3',
            id: sand.id,
            lolfiId: sand.externalId,
            name: 'SAND George',
          },
          magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
          modifiedOn: null,
          submittedOn: { day: 5, month: 12, year: 2026 },
        },
        {
          appel: appelOf(specificAppelId, 'Appel à candidatures spécifique'),
          id: specific,
          magistrat: {
            currentPoste: {
              fonction: { id: 'PR', label: 'Procureur de la République' },
              juridiction: { id: 'CA  GRENOBLE', label: "Cour d'appel de Grenoble" },
            },
            grade: 'G3',
            id: zola.id,
            lolfiId: zola.externalId,
            name: 'ZOLA Emile',
          },
          magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
          modifiedOn: null,
          submittedOn: { day: 3, month: 12, year: 2026 },
        },
      ],
      poste: { id: 'CA  REIMS', label: "Cour d'appel de Reims" },
      totalCount: 2,
    });
  });

  test('should filter the vivier of a juridiction by magistrat status and name and count each status under the search', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const grenoble = { targetJuridictions: ['CA  GRENOBLE'], type: 'SPECIFIC' as const };
    const appelId = await publishedAppel({ ...grenoble, deadline: '2100-01-15', publishedOn: '2020-01-06' });
    const [emile, alice, george] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'ALICE', lastName: 'ZOLA' },
      { firstName: 'GEORGE', lastName: 'SAND' },
    );
    const sent = { target: { id: 'CA  GRENOBLE' } };
    const asked = crypto.randomUUID();
    await sendCandidature({
      ...sent,
      appelACandidatures: { id: appelId },
      candidatureId: asked,
      magistrat: { id: emile.id },
    });
    await sendCandidature({
      ...sent,
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: alice.id },
      magistratStatus: 'UNVERIFIED',
    });
    await sendCandidature({
      ...sent,
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: george.id },
    });

    const { data } = await agent.veilleDesPostes.listVivierOfJuridiction({
      path: { juridictionId: 'CA  GRENOBLE' },
      query: { magistratStatuses: ['VERIFIED'], search: 'zola' },
      throwOnError: true,
    });

    expect({
      candidatureCount: data.candidatureCount,
      items: data.items.map(({ id }) => id),
      magistratStatuses: data.magistratStatuses.map(({ count, magistratStatus }) => ({
        count,
        id: magistratStatus.id,
      })),
      totalCount: data.totalCount,
    }).toEqual({
      candidatureCount: 3,
      items: [asked],
      magistratStatuses: [
        { count: 1, id: 'VERIFIED' },
        { count: 1, id: 'UNVERIFIED' },
      ],
      totalCount: 1,
    });
  });

  test('should sort the vivier of a juridiction by magistrat from the end of the alphabet', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['CA  MONTPELLIER'],
      type: 'SPECIFIC',
    });
    const [sand, zola] = await knownMagistrats(
      { firstName: 'GEORGE', lastName: 'SAND' },
      { firstName: 'EMILE', lastName: 'ZOLA' },
    );
    const [ofSand, ofZola] = [crypto.randomUUID(), crypto.randomUUID()];
    const montpellier = { appelACandidatures: { id: appelId }, target: { id: 'CA  MONTPELLIER' } };
    // deposited last, so the default order would list SAND first
    await sendCandidature({
      ...montpellier,
      candidatureId: ofSand,
      magistrat: { id: sand.id },
      submittedAt: '2026-12-05T10:00:00+01:00',
    });
    await sendCandidature({
      ...montpellier,
      candidatureId: ofZola,
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
    });

    const { data } = await agent.veilleDesPostes.listVivierOfJuridiction({
      path: { juridictionId: 'CA  MONTPELLIER' },
      query: { sortBy: 'magistrat', sortDesc: true },
      throwOnError: true,
    });

    expect(data.items.map(({ id }) => id)).toEqual([ofZola, ofSand]);
  });

  test('should export the vivier of a juridiction under the filters and the sort of its table', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  TOULON'],
      type: 'SPECIFIC',
    });
    const [alice, emile, unverified, sand] = await knownMagistrats(
      { firstName: 'ALICE', juridiction: 'CA  GRENOBLE', lastName: 'ZOLA' },
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'PAUL', lastName: 'ZOLA' },
      { firstName: 'GEORGE', lastName: 'SAND' },
    );
    const toulon = { appelACandidatures: { id: appelId }, target: { id: 'TJ  TOULON' } };
    const ofAlice = {
      ...toulon,
      candidatureId: crypto.randomUUID(),
      magistrat: { id: alice.id },
      submittedAt: '2026-12-05T10:00:00+01:00',
    };
    await sendCandidature(ofAlice);
    await sendCandidature({ ...ofAlice, changedAt: '2026-12-06T10:00:00+01:00' });
    // deposited first: the default order would list Alice before Emile
    await sendCandidature({
      ...toulon,
      candidatureId: crypto.randomUUID(),
      magistrat: { id: emile.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
    });
    await sendCandidature({
      ...toulon,
      candidatureId: crypto.randomUUID(),
      magistrat: { id: unverified.id },
      magistratStatus: 'UNVERIFIED',
    });
    await sendCandidature({ ...toulon, candidatureId: crypto.randomUUID(), magistrat: { id: sand.id } });

    const { data, response } = await agent.veilleDesPostes.listVivierOfJuridictionAsExcel({
      parseAs: 'arrayBuffer',
      path: { juridictionId: 'TJ  TOULON' },
      query: { magistratStatuses: ['VERIFIED'], search: 'zola', sortBy: 'magistrat', sortDesc: true },
      throwOnError: true,
    });

    expect(response.headers.get('content-disposition')).toMatch(
      /"TEST-candidatures-en-cours-tribunal-judiciaire-de-toulon-filtre-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    const [sheet] = sheetsOf(data);
    expect(sheet!.title).toBe('Candidatures en cours · Tribunal judiciaire de Toulon');
    expect(sheet!.subtitle).toMatch(/^2 candidatures · .* · Recherche : zola · Statut du magistrat : Statut vérifié$/);
    expect(sheet!.rows).toEqual([
      {
        'Appel à candidatures': 'Appel à candidatures spécifique\nDu 06/01/2020 au 15/01/2100',
        'Date de candidature': '03/12/2026',
        Identifiant: emile.externalId,
        Magistrat: 'ZOLA Emile',
        'Modifiée le': '',
        'Poste actuel': "G3 - Procureur de la République Cour d'appel de Lyon",
        'Statut du magistrat': 'Statut vérifié',
      },
      {
        'Appel à candidatures': 'Appel à candidatures spécifique\nDu 06/01/2020 au 15/01/2100',
        'Date de candidature': '05/12/2026',
        Identifiant: alice.externalId,
        Magistrat: 'ZOLA Alice',
        'Modifiée le': '06/12/2026',
        'Poste actuel': "G3 - Procureur de la République Cour d'appel de Grenoble",
        'Statut du magistrat': 'Statut vérifié',
      },
    ]);
  });

  test('should export the vivier of a profiled poste under a file name without its precision', async ({
    agent,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [targetPoste('CONSEILLER'), targetPoste('CONSEILLER', { precision, profiled: true })],
      type: 'CCASS',
    });
    const postes = await postesOf(appelId);
    const { id, posteProfileId } = postes.get('Conseiller (profilé)')!;
    const sent = { appelACandidatures: { id: appelId }, magistrat: { id: magistratId } };
    await sendCandidature({ ...sent, candidatureId: crypto.randomUUID(), target: { id } });
    await sendCandidature({
      ...sent,
      candidatureId: crypto.randomUUID(),
      target: { id: postes.get('Conseiller')!.id },
    });

    const { data, response } = await agent.veilleDesPostes.listVivierOfCourDeCassationAsExcel({
      parseAs: 'arrayBuffer',
      path: { fonction: 'CONSEILLER' },
      query: { posteProfileId: posteProfileId! },
      throwOnError: true,
    });

    expect(response.headers.get('content-disposition')).toMatch(
      /"TEST-candidatures-en-cours-conseiller-profile-de-la-cour-de-cassation-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    expect(sheetsOf(data).map(({ rows, title }) => ({ count: rows.length, title }))).toEqual([
      {
        count: 1,
        title: `Candidatures en cours · Conseiller (profilé) de la Cour de cassation - ${precision}`,
      },
    ]);
  });

  test('should not find the vivier of a juridiction whose head the CSM does not propose', async ({ agent, expect }) => {
    const { response } = await agent.veilleDesPostes.listVivierOfJuridiction({ path: { juridictionId: 'CC  PARIS' } });

    expect(response?.status).toBe(404);
  });

  test("should count the candidatures of a cour d'appel in its row", async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['CA  AIX EN PROVENCE'],
      type: 'SPECIFIC',
    });
    const [zola, sand] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'GEORGE', lastName: 'SAND' },
    );
    const generalAppelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictionTypes: ['COUR_D_APPEL'],
      type: 'GENERAL',
    });
    const aix = { appelACandidatures: { id: appelId }, target: { id: 'CA  AIX EN PROVENCE' } };
    await sendCandidature({ ...aix, candidatureId: crypto.randomUUID(), magistrat: { id: zola.id } });
    await sendCandidature({
      ...aix,
      appelACandidatures: { id: generalAppelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: zola.id },
    });
    const withdrawn = { ...aix, candidatureId: crypto.randomUUID(), magistrat: { id: sand.id } };
    await sendCandidature(withdrawn);
    await sendCandidature({ ...withdrawn, changedAt: '2026-12-04T10:00:00+01:00', status: 'WITHDRAWN' });

    const { data } = await agent.veilleDesPostes.listPremiersPresidentsCourDAppel({
      query: { search: 'Aix en Provence' },
      throwOnError: true,
    });

    expect(data.items.find(({ juridiction }) => juridiction.id === 'CA  AIX EN PROVENCE')?.candidatureCount).toBe(2);
  });

  test("should show a membre the vivier of a cour d'appel", async ({
    expect,
    magistratId,
    membre,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['CA  LYON'],
      type: 'SPECIFIC',
    });
    const candidatureId = crypto.randomUUID();
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId,
      magistrat: { id: magistratId },
      target: { id: 'CA  LYON' },
    });

    const { data: vivier } = await membre.veilleDesPostes.listVivierOfJuridiction({
      path: { juridictionId: 'CA  LYON' },
      query: { limit: 200 },
      throwOnError: true,
    });

    expect(vivier.items.map(({ id }) => id)).toContain(candidatureId);
  });

  test('should leave a candidature to a profiled poste out of the vivier of its fonction but name the poste in the candidature', async ({
    agent,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [
        targetPoste('CONSEILLER'),
        targetPoste('CONSEILLER', { precision, profiled: true }),
        targetPoste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }),
      ],
      type: 'CCASS',
    });
    const targeted = await postesOf(appelId);
    const [conseiller, profiledConseiller, presidentDeChambre]: [string, string, string] = [
      crypto.randomUUID(),
      crypto.randomUUID(),
      crypto.randomUUID(),
    ];
    const sent = { appelACandidatures: { id: appelId }, magistrat: { id: magistratId } };
    await sendCandidature({ ...sent, candidatureId: conseiller, target: { id: targeted.get('Conseiller')!.id } });
    await sendCandidature({
      ...sent,
      candidatureId: profiledConseiller,
      target: { id: targeted.get('Conseiller (profilé)')!.id },
    });
    await sendCandidature({
      ...sent,
      candidatureId: presidentDeChambre,
      target: { id: targeted.get('Président de la chambre sociale')!.id },
    });

    // other scenarios also apply to the conseillers of the Cour de cassation
    const { data } = await agent.veilleDesPostes.listVivierOfCourDeCassation({
      path: { fonction: 'CONSEILLER' },
      query: { limit: 200 },
      throwOnError: true,
    });
    const opened = await agent.appelsACandidatures.findCandidature({
      path: { appelId, candidatureId: profiledConseiller },
      throwOnError: true,
    });

    expect({
      ids: data.items.map(({ id }) => id),
      opened: opened.data.targetPoste,
      poste: data.poste,
    }).toEqual({
      ids: expect.arrayContaining([conseiller]),
      opened: { label: `Conseiller (profilé) - ${precision}` },
      poste: { id: 'CONSEILLER', label: 'Conseillers de la Cour de cassation' },
    });
    expect(data.items.map(({ id }) => id)).not.toContain(profiledConseiller);
    expect(data.items.map(({ id }) => id)).not.toContain(presidentDeChambre);
  });

  test('should count in the tab of a fonction of the Cour de cassation its candidatures but not those of its profiled postes', async ({
    agent,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [
        targetPoste('CONSEILLER_REFERENDAIRE'),
        targetPoste('CONSEILLER_REFERENDAIRE', { precision, profiled: true }),
      ],
      type: 'CCASS',
    });
    const postes = await postesOf(appelId);
    const target = { id: postes.get('Conseiller référendaire')!.id };
    const conseillersReferendaires = async () => {
      const { data } = await agent.veilleDesPostes.listMagistratsCourDeCassation({ throwOnError: true });
      return data.fonctions.find(({ id }) => id === 'CONSEILLER_REFERENDAIRE')!.viviers[0]!.candidatureCount;
    };
    // other scenarios also apply to the conseillers référendaires
    const before = await conseillersReferendaires();
    const sent = { appelACandidatures: { id: appelId }, magistrat: { id: magistratId }, target };
    await sendCandidature({ ...sent, candidatureId: crypto.randomUUID() });
    const withdrawn = { ...sent, candidatureId: crypto.randomUUID() };
    await sendCandidature(withdrawn);
    await sendCandidature({ ...withdrawn, changedAt: '2026-12-04T10:00:00+01:00', status: 'WITHDRAWN' });
    await sendCandidature({
      ...sent,
      candidatureId: crypto.randomUUID(),
      target: { id: postes.get('Conseiller référendaire (profilé)')!.id },
    });

    expect(await conseillersReferendaires()).toBe(before + 1);
  });

  test('should count and list the candidatures of a profiled poste from one appel to the next', async ({
    agent,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const form = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'CCASS' as const };
    const first = await publishedAppel({
      ...form,
      targetPostes: [targetPoste('CONSEILLER'), targetPoste('CONSEILLER', { precision, profiled: true })],
    });
    const { posteProfileId } = (await postesOf(first)).get('Conseiller (profilé)')!;
    const second = await publishedAppel({
      ...form,
      targetPostes: [targetPoste('CONSEILLER', { posteProfileId, precision, profiled: true })],
    });
    const [inFirst, inSecond, notProfiled]: [string, string, string] = [
      crypto.randomUUID(),
      crypto.randomUUID(),
      crypto.randomUUID(),
    ];
    const magistrat = { id: magistratId };
    await sendCandidature({
      appelACandidatures: { id: first },
      candidatureId: inFirst,
      magistrat,
      target: { id: (await postesOf(first)).get('Conseiller (profilé)')!.id },
    });
    await sendCandidature({
      appelACandidatures: { id: second },
      candidatureId: inSecond,
      magistrat,
      target: { id: (await postesOf(second)).get('Conseiller (profilé)')!.id },
    });
    await sendCandidature({
      appelACandidatures: { id: first },
      candidatureId: notProfiled,
      magistrat,
      target: { id: (await postesOf(first)).get('Conseiller')!.id },
    });

    const { data: magistrats } = await agent.veilleDesPostes.listMagistratsCourDeCassation({ throwOnError: true });
    const { data: vivier } = await agent.veilleDesPostes.listVivierOfCourDeCassation({
      path: { fonction: 'CONSEILLER' },
      query: { limit: 200, posteProfileId: posteProfileId! },
      throwOnError: true,
    });

    expect(
      magistrats.fonctions
        .find(({ id }) => id === 'CONSEILLER')!
        .viviers.find(({ posteProfile }) => posteProfile?.id === posteProfileId),
    ).toEqual({ candidatureCount: 2, chambre: null, posteProfile: { id: posteProfileId, precision } });
    expect({ ids: vivier.items.map(({ id }) => id).toSorted(), poste: vivier.poste }).toEqual({
      ids: [inFirst, inSecond].toSorted(),
      poste: { id: posteProfileId, label: `Conseiller (profilé) de la Cour de cassation - ${precision}` },
    });
  });

  test('should not find a profiled poste in the vivier of another poste', async ({
    agent,
    expect,
    postesOf,
    publishedAppel,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [targetPoste('CONSEILLER', { precision: uniquePrecision('chargé de mission'), profiled: true })],
      type: 'CCASS',
    });
    const { posteProfileId } = (await postesOf(appelId)).get('Conseiller (profilé)')!;

    const { response } = await agent.veilleDesPostes.listVivierOfCourDeCassation({
      path: { fonction: 'CONSEILLER_REFERENDAIRE' },
      query: { posteProfileId: posteProfileId! },
    });

    expect(response?.status).toBe(404);
  });

  test('should not find a profiled poste in the vivier of a chambre', async ({
    agent,
    expect,
    postesOf,
    publishedAppel,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [targetPoste('CONSEILLER', { precision: uniquePrecision('chargé de mission'), profiled: true })],
      type: 'CCASS',
    });
    const { posteProfileId } = (await postesOf(appelId)).get('Conseiller (profilé)')!;

    const { response } = await agent.veilleDesPostes.listVivierOfCourDeCassation({
      path: { fonction: 'CONSEILLER' },
      query: { chambre: 'SOCIALE', posteProfileId: posteProfileId! },
    });

    expect(response?.status).toBe(404);
  });

  test('should list in the vivier of a chambre the candidatures of its president only', async ({
    agent,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [
        targetPoste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }),
        targetPoste('PRESIDENT_DE_CHAMBRE', { chambre: 'CRIMINELLE' }),
      ],
      type: 'CCASS',
    });
    const targeted = await postesOf(appelId);
    const [sociale, criminelle]: [string, string] = [crypto.randomUUID(), crypto.randomUUID()];
    const sent = { appelACandidatures: { id: appelId }, magistrat: { id: magistratId } };
    await sendCandidature({
      ...sent,
      candidatureId: sociale,
      target: { id: targeted.get('Président de la chambre sociale')!.id },
    });
    await sendCandidature({
      ...sent,
      candidatureId: criminelle,
      target: { id: targeted.get('Président de la chambre criminelle')!.id },
    });

    const { data } = await agent.veilleDesPostes.listVivierOfCourDeCassation({
      path: { fonction: 'PRESIDENT_DE_CHAMBRE' },
      query: { chambre: 'SOCIALE', limit: 200 },
      throwOnError: true,
    });

    expect({ ids: data.items.map(({ id }) => id), poste: data.poste }).toEqual({
      ids: expect.arrayContaining([sociale]),
      poste: { id: 'SOCIALE', label: 'Président de la chambre sociale de la Cour de cassation' },
    });
    expect(data.items.map(({ id }) => id)).not.toContain(criminelle);
  });

  test('should not find one vivier for all the présidents de chambre', async ({ agent, expect }) => {
    const { response } = await agent.veilleDesPostes.listVivierOfCourDeCassation({
      path: { fonction: 'PRESIDENT_DE_CHAMBRE' },
    });

    expect(response?.status).toBe(404);
  });

  test('should count the candidatures of each chambre in the tab of the présidents de chambre', async ({
    agent,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [targetPoste('PRESIDENT_DE_CHAMBRE', { chambre: 'TROISIEME_CIVILE' })],
      type: 'CCASS',
    });
    const target = { id: (await postesOf(appelId)).get('Président de la troisième chambre civile')!.id };
    const chambres = async () => {
      const { data } = await agent.veilleDesPostes.listMagistratsCourDeCassation({ throwOnError: true });
      return data.fonctions
        .find(({ id }) => id === 'PRESIDENT_DE_CHAMBRE')!
        .viviers.map(({ candidatureCount, chambre }) => [chambre?.id, candidatureCount] as const);
    };
    // other scenarios apply to the présidents de chambre too: only the difference counts
    const before = new Map(await chambres());
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: magistratId },
      target,
    });

    expect(await chambres()).toEqual(
      (['PREMIERE_CIVILE', 'DEUXIEME_CIVILE', 'TROISIEME_CIVILE', 'COMMERCIALE', 'SOCIALE', 'CRIMINELLE'] as const).map(
        (chambre) => [chambre, before.get(chambre)! + (chambre === 'TROISIEME_CIVILE' ? 1 : 0)],
      ),
    );
  });

  test('should count the candidatures of a tribunal judiciaire in its row', async ({
    agent,
    expect,
    magistratId,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  BEZIERS'],
      type: 'SPECIFIC',
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: magistratId },
      target: { id: 'TJ  BEZIERS' },
    });

    const { data } = await agent.veilleDesPostes.listPresidentsTribunalJudiciaire({
      query: { search: 'Béziers' },
      throwOnError: true,
    });

    expect(data.items.find(({ juridiction }) => juridiction.id === 'TJ  BEZIERS')?.candidatureCount).toBe(1);
  });
});

/** the presidents of the tribunaux judiciaires are named by the formation of the siège */
async function siegePresidentDeSeance(fixtures: {
  admin: TestStepsAdmin;
  registerUser: (role: 'MEMBRE_DU_SIEGE') => Promise<{ id: string }>;
}): Promise<string> {
  const presidentDeSeance = await fixtures.registerUser('MEMBRE_DU_SIEGE');
  await fixtures.admin.administration.updateRole({
    body: { role: 'PRESIDENT_SIEGE' },
    path: { userId: presidentDeSeance.id },
    throwOnError: true,
  });
  return presidentDeSeance.id;
}

/** as the client does from the row it opens */
function vacancePathOf(row: { magistrat: { id: string; posteId: number } | null }): {
  magistratId: string;
  posteId: number;
} {
  return { magistratId: row.magistrat!.id, posteId: row.magistrat!.posteId };
}

/** the form travels as a JSON part of the multipart body: the generated client types it as the object it holds */
function vacanceForm(form: DeclareVacancePosteDto['form']): DeclareVacancePosteDto['form'] {
  return new Blob([JSON.stringify(form)], { type: 'application/json' }) as unknown as DeclareVacancePosteDto['form'];
}

function lolfiDateIn(offset: { months: number; years: number }): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + offset.years, date.getMonth() + offset.months);
  return date.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
}

function dateOnlyIn(offset: { months: number; years: number }): { day: number; month: number; year: number } {
  const [day, month, year] = lolfiDateIn(offset).split('/').map(Number);
  return { day: day!, month: month!, year: year! };
}
