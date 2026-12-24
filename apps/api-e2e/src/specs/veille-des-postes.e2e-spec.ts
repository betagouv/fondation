import * as crypto from 'node:crypto';

import { targetPost, test, uniquePrecision } from '../fixtures.ts';
import type { DeclarePositionVacancyDto } from '../generated/api/types.ts';
import type { TestStepsAdmin } from '../steps.ts';
import { isoDate } from '../utils/date.ts';
import { makeFile } from '../utils/files.ts';
import * as seed from '../utils/seed.ts';

/** fixed far from any alert, so that the scenarios keep their alerts whatever the day they run */
const TWO_YEARS_AGO = { months: 0, years: -2 };
const YOUNG_BIRTH_DATE = '01/01/1980';

test.describe('Veille des postes E2E', () => {
  test('should declare a vacancy with its attachment, then come back to the computed status', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  GRASSE'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          position: president,
          targetPosition: president,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items[0]!;
    };
    const path = vacancyPathOf(await listed());

    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        files: [makeFile({ name: 'decision.pdf', type: 'application/pdf' })],
        form: vacancyForm({ reason: 'OTHER', reasonDetail: 'Détachement', startDate: '2026-01-05' }),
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
        reason: { id: 'OTHER', label: 'Autre motif' },
      },
    });
    const { data: found } = await agent.veilleDesPostes.findPositionVacancy({ path, throwOnError: true });
    expect(found.status).toEqual({
      detail: 'Depuis le 05/01/2026',
      hint: 'Détachement',
      id: 'VACANT',
      label: 'Vacant',
      reason: { id: 'OTHER', label: 'Autre motif' },
    });
    expect(found.vacancy).toEqual({
      attachments: [expect.objectContaining({ name: 'decision.pdf' })],
      reason: { id: 'OTHER', label: 'Autre' },
      reasonDetail: 'Détachement',
      startDate: { day: 5, month: 1, year: 2026 },
      updatedAt: expect.any(String),
      updatedBy: expect.objectContaining({ id: expect.any(String) }),
    });

    await agent.veilleDesPostes.withdrawPositionVacancy({ path, throwOnError: true });

    expect((await listed()).status).toEqual({
      detail: null,
      hint: null,
      id: 'MAY_BECOME_VACANT',
      label: 'Susceptible de devenir vacant',
      reason: null,
    });
  });

  test('should show a member only the reason and the date of a vacancy in the three tables and the comment without its author', async ({
    agent,
    expect,
    member,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const positions = [
      { function: seed.functions.C, grade: 'G3sup' as const, jurisdiction: seed.jurisdictions['CC  PARIS'] },
      { function: seed.functions.P, grade: 'G3' as const, jurisdiction: seed.jurisdictions['TJ  NARBONNE'] },
      { function: seed.functions.PP, grade: 'G3sup' as const, jurisdiction: seed.jurisdictions['CA  TOULOUSE'] },
    ];
    await sessions.createOne({
      candidates: positions.map((position) => ({
        birthDate: YOUNG_BIRTH_DATE,
        firstName: 'ZOE',
        installationDate: lolfiDateIn(TWO_YEARS_AGO),
        lastName,
        position,
        targetPosition: position,
      })),
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });
    const listHolders = async () => {
      const search = { query: { search: lastName }, throwOnError: true } as const;
      const tables = await Promise.all([
        member.veilleDesPostes.listCourtOfCassationHolders(search),
        member.veilleDesPostes.listJudicialCourtPresidents(search),
        member.veilleDesPostes.listCourtOfAppealFirstPresidents(search),
      ]);
      return tables.map(({ data }) => data.items);
    };
    const paths = (await listHolders()).map(([holder]) => vacancyPathOf(holder!));
    for (const path of paths)
      await agent.veilleDesPostes.declarePositionVacancy({
        body: {
          files: [makeFile({ name: 'decision.pdf', type: 'application/pdf' })],
          form: vacancyForm({ reason: 'OTHER', reasonDetail: 'Détachement', startDate: '2026-01-05' }),
        },
        path,
        throwOnError: true,
      });
    const path = paths[0]!;
    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Souhaite partir en 2027' },
      path,
      throwOnError: true,
    });

    const listed = await listHolders();
    const { data: found } = await member.veilleDesPostes.findPositionVacancy({ path, throwOnError: true });
    const { data: commented } = await member.veilleDesPostes.findPositionComment({ path, throwOnError: true });

    const vacantStatus = {
      detail: 'Depuis le 05/01/2026',
      hint: null,
      reason: expect.objectContaining({ id: 'OTHER' }),
    };
    expect({
      comment: commented,
      found: { status: found.status, vacancy: found.vacancy },
      listed: listed.map((holders) => holders.map(({ status }) => status)),
    }).toEqual({
      comment: { comment: 'Souhaite partir en 2027', lastChange: null, maxLength: expect.any(Number) },
      found: { status: expect.objectContaining(vacantStatus), vacancy: null },
      listed: [
        [expect.objectContaining(vacantStatus)],
        [expect.objectContaining(vacantStatus)],
        [expect.objectContaining(vacantStatus)],
      ],
    });
  });

  test('should filter a vacancy declared in eight months within the next twelve months', async ({
    agent,
    expect,
    heldPositionOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  GRASSE'],
    };
    const { files } = await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          position: president,
          targetPosition: president,
        },
      ],
      // a session beyond twelve months gives the proposal no deadline: only the vacancy answers the filter
      createdAt: lolfiDateIn({ months: 0, years: 2 }),
      name: `Transparence ${lastName}`,
    });
    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        form: vacancyForm({
          reason: 'TRANSFER',
          startDate: isoDate(dateOnlyIn({ months: 8, years: 0 })),
        }),
      },
      path: await heldPositionOf(files[0]!.magistratId),
      throwOnError: true,
    });
    const listedWithin = async (deadline: 'WITHIN_SIX_MONTHS' | 'WITHIN_TWELVE_MONTHS') => {
      const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
        query: { deadlines: [deadline], search: lastName },
        throwOnError: true,
      });
      return data.items.map(({ magistrat }) => magistrat?.id);
    };

    expect(await listedWithin('WITHIN_TWELVE_MONTHS')).toEqual([files[0]!.magistratId]);
    expect(await listedWithin('WITHIN_SIX_MONTHS')).toEqual([]);
  });

  test('should keep the vacancy of a president who left until a successor of another grade heads the court', async ({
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
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  CARCASSONNE'],
    };
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['CA  LYON'],
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
        query: { search: `Carcassonne ${lastName}` },
        throwOnError: true,
      });
      return data.items;
    };
    await lolfi.ingest([
      { candidates: [{ ...president, position: carcassonne, targetPosition: counsellor }], createdAt: '22/04/2026' },
    ]);
    const path = vacancyPathOf((await listed())[0]!);
    const fileName = `${lastName}.pdf`;
    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        files: [makeFile({ name: fileName, type: 'application/pdf' })],
        form: vacancyForm({ reason: 'RETIREMENT', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });

    await lolfi.ingest([
      { candidates: [{ ...president, position: counsellor, targetPosition: counsellor }], createdAt: '22/04/2026' },
    ]);

    const status = {
      detail: 'Depuis le 05/01/2026',
      hint: null,
      id: 'VACANT',
      label: 'Vacant',
      reason: { id: 'RETIREMENT', label: 'Retraite' },
    };
    expect(await listed()).toEqual([
      expect.objectContaining({
        alerts: [],
        court: expect.objectContaining({ id: 'TJ  CARCASSONNE' }),
        installationDate: null,
        magistrat: expect.objectContaining({
          id: path.magistratId,
          name: `${lastName} Zoe`,
          positionId: path.positionId,
        }),
        status,
      }),
    ]);
    const { data: kept } = await agent.veilleDesPostes.findPositionVacancy({ path, throwOnError: true });
    expect(kept).toMatchObject({
      alerts: [],
      status,
      vacancy: { attachments: [{ name: fileName }] },
      withdrawalEffect: 'COURT_VACATED',
    });

    await lolfi.ingest([
      {
        candidates: [
          {
            ...president,
            firstName: 'BRUNO',
            id: crypto.randomInt(1e6, 1e7),
            position: { ...carcassonne, grade: 'G2' },
            targetPosition: counsellor,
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
    const gone = await agent.veilleDesPostes.findPositionVacancy({ path });
    expect(gone.response?.status).toBe(404);
    // the API no longer reaches the attachment, stored or not
    await expect.poll(() => sql`select id from files_context.files where name = ${fileName}`).toHaveLength(0);
  });

  test('should drop the vacancy and the attachment of a president who left once LOLFI removes the court', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const foix = { function: seed.functions.P, grade: 'G3' as const, jurisdiction: seed.jurisdictions['TJ  FOIX'] };
    const elsewhere = { ...foix, function: seed.functions.C, jurisdiction: seed.jurisdictions['CA  LYON'] };
    const president = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      targetPosition: elsewhere,
    };
    await lolfi.ingest([{ candidates: [{ ...president, position: foix }], createdAt: '22/04/2026' }]);
    const { data: presidents } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { search: lastName },
      throwOnError: true,
    });
    const path = vacancyPathOf(presidents.items[0]!);
    const fileName = `${lastName}.pdf`;
    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        files: [makeFile({ name: fileName, type: 'application/pdf' })],
        form: vacancyForm({ reason: 'RETIREMENT', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });
    // the generated archives never remove a court
    await sql`
      update data_administration_context.jurisdictions set date_suppression = '2026-01-01'
      where codejur = ${foix.jurisdiction.id}
    `;

    await lolfi.ingest([{ candidates: [{ ...president, position: elsewhere }], createdAt: '22/04/2026' }]);

    const vacancy = await agent.veilleDesPostes.findPositionVacancy({ path });
    expect(vacancy.response?.status).toBe(404);
    // the API no longer reaches the attachment, stored or not
    await expect.poll(() => sql`select id from files_context.files where name = ${fileName}`).toHaveLength(0);
  });

  test('should keep the vacancy and the comment of a counsellor who left the Cour de cassation until the reset', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CC  PARIS'],
    };
    const elsewhere = { ...counsellor, grade: 'G3' as const, jurisdiction: seed.jurisdictions['CA  LYON'] };
    const zoe = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      installationDate: lolfiDateIn(TWO_YEARS_AGO),
      lastName,
      targetPosition: elsewhere,
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listCourtOfCassationHolders({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items;
    };
    const commentOf = async (path: { magistratId: string; positionId: number }) => {
      const { data } = await agent.veilleDesPostes.findPositionComment({ path, throwOnError: true });
      return data.comment;
    };
    await lolfi.ingest([{ candidates: [{ ...zoe, position: counsellor }], createdAt: '22/04/2026' }]);
    const path = vacancyPathOf((await listed())[0]!);
    const fileName = `${lastName}.pdf`;
    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        files: [makeFile({ name: fileName, type: 'application/pdf' })],
        form: vacancyForm({ reason: 'RETIREMENT', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });
    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Pot de départ à prévoir' },
      path,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...zoe, position: elsewhere }], createdAt: '22/04/2026' }]);

    const kept = expect.objectContaining({
      alerts: [],
      installationDate: null,
      magistrat: expect.objectContaining({ name: `${lastName} Zoe`, positionId: path.positionId }),
      status: expect.objectContaining({ id: 'VACANT', reason: { id: 'RETIREMENT', label: 'Retraite' } }),
    });
    expect(await listed()).toEqual([kept]);
    const { data: found } = await agent.veilleDesPostes.findPositionVacancy({ path, throwOnError: true });
    expect(found).toMatchObject({
      vacancy: { attachments: [{ name: fileName }] },
      withdrawalEffect: 'HOLDER_REMOVED',
    });
    expect(await commentOf(path)).toBe('Pot de départ à prévoir');
    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Remplacement en mars' },
      path,
      throwOnError: true,
    });

    // LOLFI does not tell who replaces whom on a shared position
    const bruno = { ...zoe, firstName: 'BRUNO', id: crypto.randomInt(1e6, 1e7), position: counsellor };
    await lolfi.ingest([{ candidates: [bruno], createdAt: '22/04/2026' }]);

    const ofBruno = expect.objectContaining({
      magistrat: expect.objectContaining({ name: `${lastName} Bruno` }),
      status: expect.objectContaining({ reason: null }),
    });
    expect(await listed()).toEqual([ofBruno, kept]);
    expect(await commentOf(path)).toBe('Remplacement en mars');

    await agent.veilleDesPostes.withdrawPositionVacancy({ path, throwOnError: true });

    expect(await listed()).toEqual([ofBruno]);
    const comment = await agent.veilleDesPostes.findPositionComment({ path });
    expect(comment.response?.status).toBe(404);
    await expect
      .poll(() => sql`select 1 from nominations_context.position_comment where magistrat_id = ${path.magistratId}`)
      .toHaveLength(0);
    await expect.poll(() => sql`select id from files_context.files where name = ${fileName}`).toHaveLength(0);
  });

  test('should keep the vacancy of a first president of the Cour de cassation until their successor', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const firstPresident = {
      function: seed.functions.PP,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CC  PARIS'],
    };
    const elsewhere = { ...firstPresident, function: seed.functions.C, jurisdiction: seed.jurisdictions['CA  LYON'] };
    const zoe = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      targetPosition: elsewhere,
    };
    const shown = async () => {
      const { data } = await agent.veilleDesPostes.listCourtOfCassationHolders({
        query: { positions: ['FIRST_PRESIDENT'], search: lastName },
        throwOnError: true,
      });
      return data.items.map(({ magistrat, status }) => [magistrat.name, status.id, status.reason?.id ?? null]);
    };
    await lolfi.ingest([{ candidates: [{ ...zoe, position: firstPresident }], createdAt: '22/04/2026' }]);
    const { data: holders } = await agent.veilleDesPostes.listCourtOfCassationHolders({
      query: { search: lastName },
      throwOnError: true,
    });
    const path = vacancyPathOf(holders.items[0]!);
    // they leave before the declared date: the position is vacant all the same
    await agent.veilleDesPostes.declarePositionVacancy({
      body: { form: vacancyForm({ reason: 'RETIREMENT', startDate: isoDate(dateOnlyIn({ months: 8, years: 0 })) }) },
      path,
      throwOnError: true,
    });
    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Pot de départ à prévoir' },
      path,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...zoe, position: elsewhere }], createdAt: '22/04/2026' }]);
    expect(await shown()).toEqual([[`${lastName} Zoe`, 'VACANT', 'RETIREMENT']]);

    const bruno = { ...zoe, firstName: 'BRUNO', id: crypto.randomInt(1e6, 1e7), position: firstPresident };
    await lolfi.ingest([{ candidates: [bruno], createdAt: '22/04/2026' }]);

    // their status follows their proposal, which the sessions of other tests can change
    expect(await shown()).toEqual([[`${lastName} Bruno`, expect.any(String), null]]);
    const vacancy = await agent.veilleDesPostes.findPositionVacancy({ path });
    expect(vacancy.response?.status).toBe(404);
    // the API no longer reaches the comment, stored or not
    await expect
      .poll(() => sql`select 1 from nominations_context.position_comment where magistrat_id = ${path.magistratId}`)
      .toHaveLength(0);
  });

  test('should tell apart the two positions of a magistrat promoted within the Cour de cassation', async ({
    agent,
    expect,
    lolfi,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CC  PARIS'],
    };
    const chamberPresident = { ...counsellor, function: seed.functions.PC };
    const magistrat = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      targetPosition: chamberPresident,
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listCourtOfCassationHolders({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items;
    };
    const commentAndReasonByPosition = async () =>
      (await listed()).map(({ magistrat: { commentPreview, positionId }, status }) => [
        positionId,
        commentPreview?.text ?? null,
        status.reason?.id ?? null,
      ]);
    await lolfi.ingest([{ candidates: [{ ...magistrat, position: counsellor }], createdAt: '22/04/2026' }]);
    const former = vacancyPathOf((await listed())[0]!);
    await agent.veilleDesPostes.declarePositionVacancy({
      body: { form: vacancyForm({ reason: 'TRANSFER', startDate: '2026-01-05' }) },
      path: former,
      throwOnError: true,
    });
    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Comme conseillère' },
      path: former,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...magistrat, position: chamberPresident }], createdAt: '22/04/2026' }]);
    const current = vacancyPathOf((await listed())[0]!);
    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Comme présidente' },
      path: current,
      throwOnError: true,
    });

    expect(await commentAndReasonByPosition()).toEqual([
      [current.positionId, 'Comme présidente', null],
      [former.positionId, 'Comme conseillère', 'TRANSFER'],
    ]);

    await agent.veilleDesPostes.withdrawPositionVacancy({ path: former, throwOnError: true });

    expect(await commentAndReasonByPosition()).toEqual([[current.positionId, 'Comme présidente', null]]);
  });

  test('should delete the comment of a magistrat who left the Cour de cassation without a declared vacancy', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CC  PARIS'],
    };
    const elsewhere = { ...counsellor, grade: 'G3' as const, jurisdiction: seed.jurisdictions['CA  LYON'] };
    const magistrat = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      targetPosition: elsewhere,
    };
    await lolfi.ingest([{ candidates: [{ ...magistrat, position: counsellor }], createdAt: '22/04/2026' }]);
    const { data: holders } = await agent.veilleDesPostes.listCourtOfCassationHolders({
      query: { search: lastName },
      throwOnError: true,
    });
    const path = vacancyPathOf(holders.items[0]!);
    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Souhaite partir en 2027' },
      path,
      throwOnError: true,
    });

    await lolfi.ingest([{ candidates: [{ ...magistrat, position: elsewhere }], createdAt: '22/04/2026' }]);

    const comment = await agent.veilleDesPostes.findPositionComment({ path });
    expect(comment.response?.status).toBe(404);
    // the API no longer reaches the comment, stored or not
    await expect
      .poll(() => sql`select 1 from nominations_context.position_comment where magistrat_id = ${path.magistratId}`)
      .toHaveLength(0);
  });

  test('should keep the comment of a magistrat a failed import moved by mistake when the vacancy of another is reset', async ({
    agent,
    expect,
    lolfi,
    sql,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CC  PARIS'],
    };
    const elsewhere = { ...counsellor, grade: 'G3' as const, jurisdiction: seed.jurisdictions['CA  LYON'] };
    const [bruno, zoe] = ['BRUNO', 'ZOE'].map((firstName) => ({
      birthDate: YOUNG_BIRTH_DATE,
      firstName,
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      position: counsellor,
      targetPosition: elsewhere,
    }));
    await lolfi.ingest([{ candidates: [bruno!, zoe!], createdAt: '22/04/2026' }]);
    const { data: holders } = await agent.veilleDesPostes.listCourtOfCassationHolders({
      query: { search: lastName },
      throwOnError: true,
    });
    const [ofBruno, ofZoe] = holders.items.map(vacancyPathOf);
    await agent.veilleDesPostes.declarePositionVacancy({
      body: { form: vacancyForm({ reason: 'RETIREMENT', startDate: '2026-01-05' }) },
      path: ofBruno!,
      throwOnError: true,
    });
    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Souhaite partir en 2027' },
      path: ofZoe!,
      throwOnError: true,
    });

    // the magistrats are saved before the wishes, whose invalid line fails the import
    const failed = await lolfi.ingest([
      { candidates: [bruno!, { ...zoe!, desiderataId: 0, position: elsewhere }], createdAt: '22/04/2026' },
    ]);
    expect(failed.status).toBe('FAILED');
    const moved = await agent.veilleDesPostes.findPositionComment({ path: ofZoe! });
    expect(moved.response?.status).toBe(404);
    await agent.veilleDesPostes.withdrawPositionVacancy({ path: ofBruno!, throwOnError: true });

    // written as the corrected import would: the archives of the tests draw another number for each position
    await sql`
      update data_administration_context.magistrat
      set current_position_id = ${String(ofZoe!.positionId)}
      where id = ${ofZoe!.magistratId}
    `;
    const { data: kept } = await agent.veilleDesPostes.findPositionComment({ path: ofZoe!, throwOnError: true });
    expect(kept.comment).toBe('Souhaite partir en 2027');
  });

  test('should edit the vacancy of a first president who left, open its attachment, then reset it', async ({
    agent,
    expect,
    lolfi,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const firstPresident = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ZOE',
      id: crypto.randomInt(1e6, 1e7),
      installationDate: lolfiDateIn(TWO_YEARS_AGO),
      lastName,
    };
    const dijon = {
      function: seed.functions.PP,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CA  DIJON'],
    };
    const counsellor = { ...dijon, function: seed.functions.C, jurisdiction: seed.jurisdictions['CA  LYON'] };
    const listed = async (search: string) => {
      const { data } = await agent.veilleDesPostes.listCourtOfAppealFirstPresidents({
        query: { search },
        throwOnError: true,
      });
      return data.items;
    };
    await lolfi.ingest([
      { candidates: [{ ...firstPresident, position: dijon, targetPosition: counsellor }], createdAt: '22/04/2026' },
    ]);
    const path = vacancyPathOf((await listed(lastName))[0]!);
    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        files: [makeFile({ name: 'arrete.pdf', type: 'application/pdf' })],
        form: vacancyForm({ reason: 'RETIREMENT', startDate: '2026-01-05' }),
      },
      path,
      throwOnError: true,
    });
    await lolfi.ingest([
      {
        candidates: [{ ...firstPresident, position: counsellor, targetPosition: counsellor }],
        createdAt: '22/04/2026',
      },
    ]);

    const startDate = dateOnlyIn({ months: 8, years: 0 });
    await agent.veilleDesPostes.declarePositionVacancy({
      body: { form: vacancyForm({ reason: 'TRANSFER', startDate: isoDate(startDate) }) },
      path,
      throwOnError: true,
    });

    // LOLFI recorded the departure before the date declared: the court is vacant all the same
    expect(await listed(lastName)).toEqual([
      expect.objectContaining({
        alerts: [],
        court: expect.objectContaining({ id: 'CA  DIJON' }),
        installationDate: null,
        magistrat: expect.objectContaining({ id: path.magistratId, positionId: path.positionId }),
        status: expect.objectContaining({
          detail: expect.stringContaining('À compter du'),
          id: 'VACANT',
          reason: { id: 'TRANSFER', label: 'Mutation' },
        }),
      }),
    ]);
    const { data: found } = await agent.veilleDesPostes.findPositionVacancy({ path, throwOnError: true });
    expect(found.vacancy).toMatchObject({ reason: { id: 'TRANSFER' }, startDate });
    const { data: opened } = await agent.veilleDesPostes.openPositionVacancyAttachment({
      path: { ...path, fileId: found.vacancy!.attachments[0]!.id },
      throwOnError: true,
    });
    expect(opened.name).toBe('arrete.pdf');

    await agent.veilleDesPostes.withdrawPositionVacancy({ path, throwOnError: true });

    expect(await listed('Dijon')).toEqual([
      expect.objectContaining({
        magistrat: null,
        status: { detail: null, hint: null, id: 'VACANT', label: 'Vacant', reason: null },
      }),
    ]);
    const declaredAgain = await agent.veilleDesPostes.declarePositionVacancy({
      body: { form: vacancyForm({ reason: 'RETIREMENT', startDate: '2026-01-05' }) },
      path,
    });
    expect(declaredAgain.response?.status).toBe(404);
  });

  test('should tell apart the vacancy a president left on their former court from the one of their new court', async ({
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
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  PERPIGNAN'],
    };
    const rodez = { ...perpignan, jurisdiction: seed.jurisdictions['TJ  RODEZ'] };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items;
    };
    const reasonsByCourt = async () => (await listed()).map(({ court, status }) => [court.id, status.reason?.id]);
    await lolfi.ingest([
      { candidates: [{ ...president, position: perpignan, targetPosition: rodez }], createdAt: '22/04/2026' },
    ]);
    const former = vacancyPathOf((await listed())[0]!);
    // a date to come: only the departure from Perpignan makes it vacant
    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        form: vacancyForm({ reason: 'TRANSFER', startDate: isoDate(dateOnlyIn({ months: 8, years: 0 })) }),
      },
      path: former,
      throwOnError: true,
    });

    await lolfi.ingest([
      { candidates: [{ ...president, position: rodez, targetPosition: rodez }], createdAt: '22/04/2026' },
    ]);

    const { data: left } = await agent.veilleDesPostes.findPositionVacancy({ path: former, throwOnError: true });
    expect(left).toMatchObject({ alerts: [], status: { id: 'VACANT', reason: { id: 'TRANSFER' } } });
    const rows = await listed();
    expect(rows).toEqual([
      expect.objectContaining({
        alerts: [],
        court: expect.objectContaining({ id: 'TJ  PERPIGNAN' }),
        installationDate: null,
        status: expect.objectContaining({ id: 'VACANT', reason: { id: 'TRANSFER', label: 'Mutation' } }),
      }),
      expect.objectContaining({
        court: expect.objectContaining({ id: 'TJ  RODEZ' }),
        installationDate: dateOnlyIn(TWO_YEARS_AGO),
        status: expect.objectContaining({ reason: null }),
      }),
    ]);
    const current = vacancyPathOf(rows[1]!);
    expect(current.magistratId).toBe(former.magistratId);

    await agent.veilleDesPostes.declarePositionVacancy({
      body: { form: vacancyForm({ reason: 'RETIREMENT', startDate: '2026-02-05' }) },
      path: current,
      throwOnError: true,
    });
    expect(await reasonsByCourt()).toEqual([
      ['TJ  PERPIGNAN', 'TRANSFER'],
      ['TJ  RODEZ', 'RETIREMENT'],
    ]);

    await agent.veilleDesPostes.withdrawPositionVacancy({ path: former, throwOnError: true });
    expect(await reasonsByCourt()).toEqual([['TJ  RODEZ', 'RETIREMENT']]);
  });

  test('should show the vacancy of the latest nominated of two presidents, then the latest they left', async ({
    agent,
    expect,
    lolfi,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const albi = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  ALBI'],
    };
    const counsellor = { ...albi, function: seed.functions.C, jurisdiction: seed.jurisdictions['CA  LYON'] };
    const aline = {
      birthDate: YOUNG_BIRTH_DATE,
      firstName: 'ALINE',
      id: crypto.randomInt(1e6, 1e7),
      lastName,
      nominationDate: '01/09/2020',
      targetPosition: counsellor,
    };
    const bruno = { ...aline, firstName: 'BRUNO', id: crypto.randomInt(1e6, 1e7), nominationDate: '01/09/2024' };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
        query: { search: 'Albi' },
        throwOnError: true,
      });
      return data.items;
    };
    const shown = async () =>
      (await listed()).map(({ magistrat, status }) => [magistrat?.name, status.reason?.id ?? null]);
    const declare = async (reason: DeclarePositionVacancyDto['form']['reason'], startDate: string) => {
      const path = vacancyPathOf((await listed())[0]!);
      await agent.veilleDesPostes.declarePositionVacancy({
        body: { form: vacancyForm({ reason, startDate }) },
        path,
        throwOnError: true,
      });
      return path;
    };
    await lolfi.ingest([{ candidates: [{ ...aline, position: albi }], createdAt: '22/04/2026' }]);
    const ofAline = await declare('RETIREMENT', '2026-03-05');
    await lolfi.ingest([
      {
        candidates: [
          { ...aline, position: albi },
          { ...bruno, position: albi },
        ],
        createdAt: '22/04/2026',
      },
    ]);

    // both are in post: the vacancy of Aline is kept without showing on the row of Bruno
    expect(await shown()).toEqual([[`${lastName} Bruno`, null]]);
    await declare('TRANSFER', '2026-01-05');
    expect(await shown()).toEqual([[`${lastName} Bruno`, 'TRANSFER']]);

    await lolfi.ingest([
      {
        candidates: [
          { ...aline, position: counsellor },
          { ...bruno, position: counsellor },
        ],
        createdAt: '22/04/2026',
      },
    ]);

    expect(await shown()).toEqual([[`${lastName} Aline`, 'RETIREMENT']]);
    await agent.veilleDesPostes.withdrawPositionVacancy({ path: ofAline, throwOnError: true });
    expect(await shown()).toEqual([[`${lastName} Bruno`, 'TRANSFER']]);
  });

  test('should keep the vacancy of a president LOLFI puts on another position of their court', async ({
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
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  NIMES'],
    };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
        query: { search: lastName },
        throwOnError: true,
      });
      return data.items;
    };
    await lolfi.ingest([
      { candidates: [{ ...president, position: nimes, targetPosition: nimes }], createdAt: '22/04/2026' },
    ]);
    const path = vacancyPathOf((await listed())[0]!);
    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        form: vacancyForm({ reason: 'TRANSFER', startDate: isoDate(dateOnlyIn({ months: 8, years: 0 })) }),
      },
      path,
      throwOnError: true,
    });

    const promoted = { ...nimes, grade: 'G3sup' as const };
    await lolfi.ingest([
      { candidates: [{ ...president, position: promoted, targetPosition: promoted }], createdAt: '22/04/2026' },
    ]);

    // still in post: only likely to become vacant until the date declared
    const status = expect.objectContaining({ id: 'MAY_BECOME_VACANT', reason: { id: 'TRANSFER', label: 'Mutation' } });
    const rows = await listed();
    expect(rows).toEqual([expect.objectContaining({ installationDate: dateOnlyIn(TWO_YEARS_AGO), status })]);
    expect(vacancyPathOf(rows[0]!)).toEqual(path);
    const { data: found } = await agent.veilleDesPostes.findPositionVacancy({ path, throwOnError: true });
    expect(found).toMatchObject({
      status,
      vacancy: { reason: { id: 'TRANSFER' } },
      withdrawalEffect: 'STATUS_RECOMPUTED',
    });

    await agent.veilleDesPostes.withdrawPositionVacancy({ path, throwOnError: true });

    // the side panel still designates the former position
    const { data: reset } = await agent.veilleDesPostes.findPositionVacancy({ path, throwOnError: true });
    expect(reset).toMatchObject({ status: { reason: null }, vacancy: null });
    // occupied or not according to its alerts, which the import computes after it reads as succeeded
    expect(reset.status.id).not.toBe('VACANT');
    await agent.veilleDesPostes.declarePositionVacancy({
      body: { form: vacancyForm({ reason: 'RETIREMENT', startDate: '2026-01-05' }) },
      path,
      throwOnError: true,
    });
    expect(await listed()).toEqual([
      expect.objectContaining({
        status: expect.objectContaining({ id: 'VACANT', reason: { id: 'RETIREMENT', label: 'Retraite' } }),
      }),
    ]);
  });

  test('should find a court of appeal by its ressort and its first president', async ({ agent, expect, sessions }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const firstPresident = {
      function: seed.functions.PP,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CA  LYON'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          position: firstPresident,
          targetPosition: firstPresident,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listCourtOfAppealFirstPresidents({
      query: { search: `Lyon ${lastName}` },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      {
        alerts: [
          expect.objectContaining({ id: 'PROPOSED_IN_SESSION', shortLabel: 'Proposé en session du 22/04/2026' }),
        ],
        // other scenarios send applications to the first president of Lyon
        applicationCount: expect.any(Number),
        commentPreview: null,
        court: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
        installationDate: dateOnlyIn(TWO_YEARS_AGO),
        magistrat: {
          id: expect.any(String),
          name: `${lastName} Zoe`,
          positionId: expect.any(Number),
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

  test('should find a judicial court by its ressort and its president, and count it in its ressort', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  GRASSE'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          position: president,
          targetPosition: president,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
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
        // other scenarios send applications to the president of Grasse
        applicationCount: expect.any(Number),
        commentPreview: null,
        court: { id: 'TJ  GRASSE', label: 'Tribunal judiciaire de Grasse' },
        installationDate: dateOnlyIn(TWO_YEARS_AGO),
        magistrat: {
          id: expect.any(String),
          name: `${lastName} Zoe`,
          positionId: expect.any(Number),
          title: expect.any(String),
        },
        // the archive of the test labels a court of appeal only met as a ressort with its code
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

    const { data: otherRessort } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { ressorts: ['CA  LYON'], search: lastName },
      throwOnError: true,
    });

    expect(otherRessort.items).toEqual([]);
  });

  test('should give the president of a court the comment of their court', async ({
    agent,
    expect,
    heldPositionOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  TOULON'],
    };
    const { files } = await sessions.createOne({
      candidates: [
        { birthDate: YOUNG_BIRTH_DATE, firstName: 'ZOE', lastName, position: president, targetPosition: president },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });
    await agent.veilleDesPostes.writeCourtComment({
      body: { comment: `Intérim ${lastName}` },
      path: { courtId: 'TJ  TOULON' },
      throwOnError: true,
    });

    const { data } = await agent.veilleDesPostes.findPositionComment({
      path: await heldPositionOf(files[0]!.magistratId),
      throwOnError: true,
    });

    expect(data.comment).toBe(`Intérim ${lastName}`);
  });

  test('should keep the comment of a court when LOLFI moves its president', async ({ agent, expect, sessions }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const narbonne = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  NARBONNE'],
    };
    const beziers = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  BEZIERS'],
    };
    const holder = { birthDate: YOUNG_BIRTH_DATE, firstName: 'ZOE', lastName };
    await sessions.createOne({
      candidates: [{ ...holder, position: narbonne, targetPosition: narbonne }],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName} à Narbonne`,
    });
    await agent.veilleDesPostes.writeCourtComment({
      body: { comment: `Successeur pressenti ${lastName}` },
      path: { courtId: 'TJ  NARBONNE' },
      throwOnError: true,
    });

    await sessions.createOne({
      candidates: [{ ...holder, position: beziers, targetPosition: beziers }],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName} à Béziers`,
    });

    const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { search: 'Narbonne' },
      throwOnError: true,
    });
    // no other test names a president of Narbonne: the court is left without one
    expect(data.items).toEqual([
      expect.objectContaining({
        commentPreview: { isCut: false, text: `Successeur pressenti ${lastName}` },
        court: expect.objectContaining({ id: 'TJ  NARBONNE' }),
        magistrat: null,
      }),
    ]);
  });

  test('should leave out the favorable proposal of a holder LOLFI already put on the position it targets', async ({
    admin,
    agent,
    docs,
    expect,
    member,
    registerUser,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const grasse = { function: seed.functions.P, grade: 'G3' as const, jurisdiction: seed.jurisdictions['TJ  GRASSE'] };
    const session = await sessions.createOne(
      {
        candidates: [
          {
            birthDate: YOUNG_BIRTH_DATE,
            firstName: 'ZOE',
            installationDate: lolfiDateIn(TWO_YEARS_AGO),
            lastName,
            position: grasse,
            targetPosition: grasse,
          },
        ],
        createdAt: '22/04/2026',
        name: `Transparence ${lastName}`,
      },
      { outcome: { comment: null, value: 'VALIDATED' }, reporters: [member['@user']!] },
    );
    await agent.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });
    const presidentDeSeanceId = await siegePresidentDeSeance({ admin, registerUser });
    await docs.officialReport(await docs.ordreDuJour(session, { presidentDeSeanceId }), {
      presidentDeSeanceId,
      status: 'VALIDATED',
    });

    const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { search: lastName },
      throwOnError: true,
    });

    expect(data.items).toEqual([expect.objectContaining({ alerts: [] })]);
  });

  test('should leave out the proposal of a holder once a validated official report gives it an unfavorable outcome', async ({
    admin,
    agent,
    docs,
    expect,
    member,
    registerUser,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const grasse = { function: seed.functions.P, grade: 'G3' as const, jurisdiction: seed.jurisdictions['TJ  GRASSE'] };
    const lyon = { function: seed.functions.P, grade: 'G3' as const, jurisdiction: seed.jurisdictions['TJ  LYON'] };
    const holder = { birthDate: YOUNG_BIRTH_DATE, installationDate: lolfiDateIn(TWO_YEARS_AGO), lastName };
    const session = await sessions.createOne(
      {
        candidates: [
          { ...holder, firstName: 'ZOE', position: grasse, targetPosition: grasse },
          { ...holder, firstName: 'BRUNO', position: lyon, targetPosition: lyon },
        ],
        createdAt: '22/04/2026',
        name: `Transparence ${lastName}`,
      },
      { outcome: { comment: 'Profil inadapté', value: 'NON_VALIDATED' }, reporters: [member['@user']!] },
    );
    await agent.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });
    const presidentDeSeanceId = await siegePresidentDeSeance({ admin, registerUser });
    const ordreDuJour = await docs.ordreDuJour(session, { files: [session.files[0]!], presidentDeSeanceId });
    await docs.officialReport(ordreDuJour, { presidentDeSeanceId, status: 'VALIDATED' });

    const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { search: lastName },
      throwOnError: true,
    });

    // the other file keeps the session from being reported as a whole
    expect(data.items).toEqual([
      expect.objectContaining({ alerts: [], court: expect.objectContaining({ id: 'TJ  GRASSE' }) }),
      expect.objectContaining({
        alerts: [expect.objectContaining({ id: 'PROPOSED_IN_SESSION' })],
        court: expect.objectContaining({ id: 'TJ  LYON' }),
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
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TPI SAINT PIERRE ET MIQUELON'],
    };
    const toulouse = { ...president, jurisdiction: seed.jurisdictions['TJ  TOULOUSE'] };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          civilite: 'MME',
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          position: president,
          targetPosition: president,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'BRUNO',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          position: toulouse,
          targetPosition: toulouse,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { search: lastName },
      throwOnError: true,
    });

    // by code "CA  TOULOUSE" would come before "TSA SAINT PIERRE ET MIQUELON"
    expect(
      data.ressorts.map(({ id }) => id).filter((id) => id === 'CA  TOULOUSE' || id === 'TSA SAINT PIERRE ET MIQUELON'),
    ).toEqual(['TSA SAINT PIERRE ET MIQUELON', 'CA  TOULOUSE']);
    expect(data.items).toEqual([
      expect.objectContaining({
        court: {
          id: 'TPI SAINT PIERRE ET MIQUELON',
          label: 'Tribunal de première instance de Saint-Pierre et Miquelon',
        },
        magistrat: {
          id: expect.any(String),
          name: `${lastName} Zoe`,
          positionId: expect.any(Number),
          title: 'Présidente du tribunal de première instance de Saint-Pierre et Miquelon',
        },
        ressort: { id: 'TSA SAINT PIERRE ET MIQUELON', label: expect.any(String) },
      }),
      expect.objectContaining({ court: { id: 'TJ  TOULOUSE', label: 'Tribunal judiciaire de Toulouse' } }),
    ]);
  });

  test("should list the president of a tribunal supérieur d'appel with the first presidents by city", async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TSA SAINT PIERRE ET MIQUELON'],
    };
    const toulouse = {
      function: seed.functions.PP,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CA  TOULOUSE'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          position: president,
          targetPosition: president,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'BRUNO',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName,
          position: toulouse,
          targetPosition: toulouse,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listCourtOfAppealFirstPresidents({
      query: { search: lastName },
      throwOnError: true,
    });

    // by code "CA  TOULOUSE" would come before "TSA SAINT PIERRE ET MIQUELON"
    expect(data.items).toEqual([
      expect.objectContaining({
        court: {
          id: 'TSA SAINT PIERRE ET MIQUELON',
          label: "Tribunal supérieur d'appel de Saint-Pierre et Miquelon",
        },
        magistrat: {
          id: expect.any(String),
          name: `${lastName} Zoe`,
          positionId: expect.any(Number),
          title: "Président du tribunal supérieur d'appel de Saint-Pierre et Miquelon",
        },
      }),
      expect.objectContaining({ court: { id: 'CA  TOULOUSE', label: "Cour d'appel de Toulouse" } }),
    ]);
  });

  test('should list a court of appeal without first president as vacant', async ({ agent, expect, sessions }) => {
    const prosecutor = {
      function: seed.functions.PG,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CA  AMIENS'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName: 'MARTIN',
          position: prosecutor,
          targetPosition: prosecutor,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listCourtOfAppealFirstPresidents({
      query: { limit: 100, statuses: ['VACANT'] },
      throwOnError: true,
    });

    expect(data.items).toContainEqual({
      alerts: [],
      applicationCount: 0,
      commentPreview: null,
      court: { id: 'CA  AMIENS', label: "Cour d'appel d'Amiens" },
      installationDate: null,
      magistrat: null,
      status: { detail: null, hint: null, id: 'VACANT', label: 'Vacant', reason: null },
    });
  });

  test('should filter a court of appeal without first president within the next six months', async ({
    agent,
    expect,
  }) => {
    const { data } = await agent.veilleDesPostes.listCourtOfAppealFirstPresidents({
      query: { deadlines: ['WITHIN_SIX_MONTHS'], search: 'Reims' },
      throwOnError: true,
    });

    // no test names a first president of Reims
    expect(data.items).toEqual([
      expect.objectContaining({ court: expect.objectContaining({ id: 'CA  REIMS' }), magistrat: null }),
    ]);
  });

  test('should list only the holders of the positions asked', async ({ agent, expect, sessions }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CC  PARIS'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName: `${lastName}A`,
          position: counsellor,
          targetPosition: counsellor,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'CAMILLE',
          lastName: `${lastName}B`,
          position: { ...counsellor, function: seed.functions.PC },
          targetPosition: counsellor,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listCourtOfCassationHolders({
      query: { positions: ['CHAMBER_PRESIDENT'], search: lastName },
      throwOnError: true,
    });

    expect(data.items.map(({ magistrat }) => magistrat.name)).toEqual([`${lastName}B Camille`]);
    expect(data.totalCount).toBe(1);
    expect(data.positions.map(({ count, id }) => [id, count])).toEqual([
      ['FIRST_PRESIDENT', 0],
      ['CHAMBER_PRESIDENT', 1],
      ['COUNSELLOR', 1],
      ['REFERENDARY_COUNSELLOR', 0],
      ['AUDITOR_SECOND_GRADE', 0],
      ['AUDITOR_FIRST_GRADE', 0],
    ]);
  });

  test('should list the holders of the Cour de cassation by position, then by last name', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CC  PARIS'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          installationDate: lolfiDateIn(TWO_YEARS_AGO),
          lastName: `${lastName}B`,
          position: counsellor,
          targetPosition: counsellor,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName: `${lastName}A`,
          position: counsellor,
          targetPosition: counsellor,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'CAMILLE',
          lastName: `${lastName}D`,
          position: { ...counsellor, function: seed.functions.PC },
          targetPosition: counsellor,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'BRUNO',
          lastName: `${lastName}C`,
          position: { ...counsellor, function: seed.functions.P },
          targetPosition: counsellor,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listCourtOfCassationHolders({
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
          positionId: expect.any(Number),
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
          positionId: expect.any(Number),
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
          positionId: expect.any(Number),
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

  test('should name the holder of a proposal a validated official report gives a favorable outcome', async ({
    admin,
    agent,
    docs,
    expect,
    member,
    registerUser,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const grasse = { function: seed.functions.P, grade: 'G3' as const, jurisdiction: seed.jurisdictions['TJ  GRASSE'] };
    const lyon = { function: seed.functions.P, grade: 'G3' as const, jurisdiction: seed.jurisdictions['TJ  LYON'] };
    const session = await sessions.createOne(
      {
        candidates: [
          {
            birthDate: YOUNG_BIRTH_DATE,
            civilite: 'MME',
            firstName: 'ZOE',
            installationDate: lolfiDateIn(TWO_YEARS_AGO),
            lastName,
            position: grasse,
            targetPosition: lyon,
          },
        ],
        createdAt: '22/04/2026',
        name: `Transparence ${lastName}`,
      },
      { outcome: { comment: null, value: 'VALIDATED' }, reporters: [member['@user']!] },
    );
    await agent.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });
    const presidentDeSeanceId = await siegePresidentDeSeance({ admin, registerUser });
    await docs.officialReport(await docs.ordreDuJour(session, { presidentDeSeanceId }), {
      presidentDeSeanceId,
      status: 'VALIDATED',
    });

    const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { search: lastName },
      throwOnError: true,
    });

    // LOLFI has not put her on the position of Lyon yet
    expect(data.items).toEqual([
      expect.objectContaining({
        alerts: [expect.objectContaining({ shortLabel: 'Nommée en session du 22/04/2026' })],
        court: expect.objectContaining({ id: 'TJ  GRASSE' }),
      }),
    ]);
  });

  test('should not find the vacancy nor the comment of a magistrat whose position no table lists', async ({
    agent,
    expect,
    heldPositionOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  GRASSE'],
    };
    const { files } = await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName,
          position: counsellor,
          targetPosition: counsellor,
        },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });

    const path = await heldPositionOf(files[0]!.magistratId);

    const vacancy = await agent.veilleDesPostes.findPositionVacancy({ path });
    const comment = await agent.veilleDesPostes.findPositionComment({ path });

    expect(vacancy.response?.status).toBe(404);
    expect(comment.response?.status).toBe(404);
  });

  test('should open, rename and remove an attachment of a declared vacancy', async ({
    agent,
    expect,
    heldPositionOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  GRASSE'],
    };
    const { files } = await sessions.createOne({
      candidates: [
        { birthDate: YOUNG_BIRTH_DATE, firstName: 'ZOE', lastName, position: president, targetPosition: president },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });
    const path = await heldPositionOf(files[0]!.magistratId);
    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        files: [makeFile({ name: 'arrete.pdf', type: 'application/pdf' })],
        form: vacancyForm({ reason: 'RETIREMENT', startDate: '2027-03-01' }),
      },
      path,
      throwOnError: true,
    });
    const attachments = async () => {
      const { data } = await agent.veilleDesPostes.findPositionVacancy({ path, throwOnError: true });
      return data.vacancy!.attachments;
    };
    const fileId = (await attachments())[0]!.id;

    const { data: opened } = await agent.veilleDesPostes.openPositionVacancyAttachment({
      path: { ...path, fileId },
      throwOnError: true,
    });
    expect(opened).toEqual({ id: fileId, name: 'arrete.pdf', url: expect.any(String) });

    await agent.veilleDesPostes.renamePositionVacancyAttachment({
      body: { name: 'Arrêté de mise à la retraite' },
      path: { ...path, fileId },
      throwOnError: true,
    });
    expect((await attachments()).map(({ name }) => name)).toEqual(['Arrêté de mise à la retraite.pdf']);

    await agent.veilleDesPostes.removePositionVacancyAttachment({ path: { ...path, fileId }, throwOnError: true });
    expect(await attachments()).toEqual([]);
  });

  test('should show the comment of a court of appeal and its vacancy in its table', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const firstPresident = {
      function: seed.functions.PP,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CA  MONTPELLIER'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ZOE',
          lastName,
          position: firstPresident,
          targetPosition: firstPresident,
        },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listCourtOfAppealFirstPresidents({
        query: { search: `Montpellier ${lastName}` },
        throwOnError: true,
      });
      return data.items[0]!;
    };

    await agent.veilleDesPostes.declarePositionVacancy({
      body: {
        form: vacancyForm({ reason: 'TRANSPARENCE_GDS_NOMINATION', startDate: '2026-01-05' }),
      },
      path: vacancyPathOf(await listed()),
      throwOnError: true,
    });
    await agent.veilleDesPostes.writeCourtComment({
      body: { comment: `Souhaite partir en 2027 ${lastName}` },
      path: { courtId: 'CA  MONTPELLIER' },
      throwOnError: true,
    });

    expect(await listed()).toMatchObject({
      commentPreview: { isCut: false, text: `Souhaite partir en 2027 ${lastName}` },
      status: {
        detail: 'Depuis le 05/01/2026',
        id: 'VACANT',
        reason: { id: 'TRANSPARENCE_GDS_NOMINATION', label: 'Nomination transparence GDS' },
      },
    });
  });

  test('should show the comment of a holder of the Cour de cassation in its table', async ({
    agent,
    expect,
    heldPositionOf,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const counsellor = {
      function: seed.functions.C,
      grade: 'G3sup' as const,
      jurisdiction: seed.jurisdictions['CC  PARIS'],
    };
    const { files } = await sessions.createOne({
      candidates: [
        { birthDate: YOUNG_BIRTH_DATE, firstName: 'ZOE', lastName, position: counsellor, targetPosition: counsellor },
      ],
      createdAt: '22/04/2026',
      name: `Transparence ${lastName}`,
    });

    await agent.veilleDesPostes.writePositionComment({
      body: { comment: 'Souhaite partir en 2027' },
      path: await heldPositionOf(files[0]!.magistratId),
      throwOnError: true,
    });

    const { data } = await agent.veilleDesPostes.listCourtOfCassationHolders({
      query: { search: lastName },
      throwOnError: true,
    });
    expect(data.items[0]!.magistrat.commentPreview).toEqual({ isCut: false, text: 'Souhaite partir en 2027' });
  });

  test('should warn of the retirement and of the seven years on the position of a president', async ({
    agent,
    expect,
    sessions,
  }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');
    const president = {
      function: seed.functions.P,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['TJ  LYON'],
    };
    await sessions.createOne({
      candidates: [
        {
          birthDate: lolfiDateIn({ months: 4, years: -67 }),
          firstName: 'ZOE',
          installationDate: lolfiDateIn({ months: 3, years: -7 }),
          lastName: `${lastName}A`,
          position: president,
          targetPosition: president,
        },
        {
          birthDate: YOUNG_BIRTH_DATE,
          firstName: 'ALINE',
          lastName: `${lastName}B`,
          position: { ...president, jurisdiction: seed.jurisdictions['TJ  BEZIERS'] },
          targetPosition: president,
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence annuelle',
    });

    const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { alerts: ['RETIREMENT'], search: lastName },
      throwOnError: true,
    });

    expect(data.items.map(({ alerts, magistrat }) => [magistrat?.name, alerts.map(({ id }) => id)])).toEqual([
      [`${lastName}A Zoe`, ['PROPOSED_IN_SESSION', 'SEVEN_YEARS_ON_POSITION', 'RETIREMENT']],
    ]);
    expect(data.alerts.find(({ id }) => id === 'RETIREMENT')?.count).toBe(1);
  });

  test('should write a comment on a court, show it in the table, then erase it', async ({ agent, expect }) => {
    const path = { courtId: 'TJ  NARBONNE' };
    const listed = async () => {
      const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
        query: { search: 'Narbonne' },
        throwOnError: true,
      });
      return data.items[0]!;
    };
    const write = (comment: string) =>
      agent.veilleDesPostes.writeCourtComment({ body: { comment }, path, throwOnError: true });

    await write('  Souhaite partir en 2027 ');

    const { data: found } = await agent.veilleDesPostes.findCourtComment({ path, throwOnError: true });
    expect(found).toMatchObject({
      comment: 'Souhaite partir en 2027',
      lastChange: { at: expect.any(String), by: expect.objectContaining({ id: expect.any(String) }) },
    });
    expect((await listed()).commentPreview).toEqual({ isCut: false, text: 'Souhaite partir en 2027' });

    await write('   ');

    const { data: erased } = await agent.veilleDesPostes.findCourtComment({ path, throwOnError: true });
    expect(erased).toMatchObject({ comment: null, lastChange: null });
    expect((await listed()).commentPreview).toBeNull();
  });

  test('should write a comment on a vacant court of appeal', async ({ agent, expect }) => {
    const lastName = Array.from({ length: 12 }, () => String.fromCharCode(65 + crypto.randomInt(26))).join('');

    await agent.veilleDesPostes.writeCourtComment({
      body: { comment: `Poste à pourvoir ${lastName}` },
      path: { courtId: 'CA  REIMS' },
      throwOnError: true,
    });

    const { data } = await agent.veilleDesPostes.listCourtOfAppealFirstPresidents({
      query: { search: 'Reims' },
      throwOnError: true,
    });
    // no test names a first president of Reims
    expect(data.items).toEqual([
      expect.objectContaining({
        commentPreview: { isCut: false, text: `Poste à pourvoir ${lastName}` },
        magistrat: null,
      }),
    ]);
  });

  test('should list the pool of a court of appeal from every call, the latest deposits first and without the withdrawn applications', async ({
    agent,
    expect,
    knownMagistrats,
    publishedCall,
    sendApplication,
  }) => {
    const dates = { deadline: '2100-01-15', publishedOn: '2020-01-06' };
    const specificCallId = await publishedCall({ ...dates, targetCourts: ['CA  REIMS'], type: 'SPECIFIC' });
    const generalCallId = await publishedCall({
      ...dates,
      targetCourtTypes: ['COURT_OF_APPEAL'],
      type: 'GENERAL',
    });
    const [zola, sand, martin] = await knownMagistrats(
      { court: 'CA  GRENOBLE', firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'GEORGE', lastName: 'SAND' },
      { firstName: 'CLAIRE', lastName: 'MARTIN' },
    );
    const [specific, general, withdrawn] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    const reims = { target: { id: 'CA  REIMS' } };
    await sendApplication({
      ...reims,
      applicationId: specific,
      callForApplications: { id: specificCallId },
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
    });
    await sendApplication({
      ...reims,
      applicationId: general,
      callForApplications: { id: generalCallId },
      magistrat: { id: sand.id },
      submittedAt: '2026-12-05T10:00:00+01:00',
    });
    const martinDeposit = {
      ...reims,
      applicationId: withdrawn,
      callForApplications: { id: specificCallId },
      magistrat: { id: martin.id },
      submittedAt: '2026-12-07T10:00:00+01:00',
    };
    await sendApplication(martinDeposit);
    await sendApplication({ ...martinDeposit, changedAt: '2026-12-08T10:00:00+01:00', status: 'WITHDRAWN' });

    const { data } = await agent.veilleDesPostes.listCourtPoolApplications({
      path: { courtId: 'CA  REIMS' },
      throwOnError: true,
    });

    const callOf = (id: string, label: string) => ({
      deadline: { day: 15, month: 1, year: 2100 },
      id,
      label,
      publishedOn: { day: 6, month: 1, year: 2020 },
    });
    expect({
      applicationCount: data.applicationCount,
      items: data.items,
      post: data.post,
      totalCount: data.totalCount,
    }).toEqual({
      applicationCount: 2,
      items: [
        {
          call: callOf(generalCallId, 'Appel à candidatures général'),
          id: general,
          magistrat: {
            currentPosition: {
              function: { id: 'PR', label: 'Procureur de la République' },
              jurisdiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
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
          call: callOf(specificCallId, 'Appel à candidatures spécifique'),
          id: specific,
          magistrat: {
            currentPosition: {
              function: { id: 'PR', label: 'Procureur de la République' },
              jurisdiction: { id: 'CA  GRENOBLE', label: "Cour d'appel de Grenoble" },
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
      post: { id: 'CA  REIMS', label: "Cour d'appel de Reims" },
      totalCount: 2,
    });
  });

  test('should filter the pool of a court by magistrat status and name and count each status under the search', async ({
    agent,
    expect,
    knownMagistrats,
    publishedCall,
    sendApplication,
  }) => {
    const grenoble = { targetCourts: ['CA  GRENOBLE'], type: 'SPECIFIC' as const };
    const callId = await publishedCall({ ...grenoble, deadline: '2100-01-15', publishedOn: '2020-01-06' });
    const [emile, alice, george] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'ALICE', lastName: 'ZOLA' },
      { firstName: 'GEORGE', lastName: 'SAND' },
    );
    const sent = { target: { id: 'CA  GRENOBLE' } };
    const asked = crypto.randomUUID();
    await sendApplication({
      ...sent,
      applicationId: asked,
      callForApplications: { id: callId },
      magistrat: { id: emile.id },
    });
    await sendApplication({
      ...sent,
      applicationId: crypto.randomUUID(),
      callForApplications: { id: callId },
      magistrat: { id: alice.id },
      magistratStatus: 'UNVERIFIED',
    });
    await sendApplication({
      ...sent,
      applicationId: crypto.randomUUID(),
      callForApplications: { id: callId },
      magistrat: { id: george.id },
    });

    const { data } = await agent.veilleDesPostes.listCourtPoolApplications({
      path: { courtId: 'CA  GRENOBLE' },
      query: { magistratStatuses: ['VERIFIED'], search: 'zola' },
      throwOnError: true,
    });

    expect({
      applicationCount: data.applicationCount,
      items: data.items.map(({ id }) => id),
      magistratStatuses: data.magistratStatuses.map(({ count, magistratStatus }) => ({
        count,
        id: magistratStatus.id,
      })),
      totalCount: data.totalCount,
    }).toEqual({
      applicationCount: 3,
      items: [asked],
      magistratStatuses: [
        { count: 1, id: 'VERIFIED' },
        { count: 1, id: 'UNVERIFIED' },
      ],
      totalCount: 1,
    });
  });

  test('should sort the pool of a court by magistrat from the end of the alphabet', async ({
    agent,
    expect,
    knownMagistrats,
    publishedCall,
    sendApplication,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['CA  MONTPELLIER'],
      type: 'SPECIFIC',
    });
    const [sand, zola] = await knownMagistrats(
      { firstName: 'GEORGE', lastName: 'SAND' },
      { firstName: 'EMILE', lastName: 'ZOLA' },
    );
    const [ofSand, ofZola] = [crypto.randomUUID(), crypto.randomUUID()];
    const montpellier = { callForApplications: { id: callId }, target: { id: 'CA  MONTPELLIER' } };
    // deposited last, so the default order would list SAND first
    await sendApplication({
      ...montpellier,
      applicationId: ofSand,
      magistrat: { id: sand.id },
      submittedAt: '2026-12-05T10:00:00+01:00',
    });
    await sendApplication({
      ...montpellier,
      applicationId: ofZola,
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
    });

    const { data } = await agent.veilleDesPostes.listCourtPoolApplications({
      path: { courtId: 'CA  MONTPELLIER' },
      query: { sortBy: 'magistrat', sortDesc: true },
      throwOnError: true,
    });

    expect(data.items.map(({ id }) => id)).toEqual([ofZola, ofSand]);
  });

  test('should not find the pool of a court whose head the CSM does not propose', async ({ agent, expect }) => {
    const { response } = await agent.veilleDesPostes.listCourtPoolApplications({ path: { courtId: 'CC  PARIS' } });

    expect(response?.status).toBe(404);
  });

  test('should count the applications of a court of appeal in its row', async ({
    agent,
    expect,
    knownMagistrats,
    publishedCall,
    sendApplication,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['CA  AIX EN PROVENCE'],
      type: 'SPECIFIC',
    });
    const [zola, sand] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'GEORGE', lastName: 'SAND' },
    );
    const generalCallId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourtTypes: ['COURT_OF_APPEAL'],
      type: 'GENERAL',
    });
    const aix = { callForApplications: { id: callId }, target: { id: 'CA  AIX EN PROVENCE' } };
    await sendApplication({ ...aix, applicationId: crypto.randomUUID(), magistrat: { id: zola.id } });
    await sendApplication({
      ...aix,
      applicationId: crypto.randomUUID(),
      callForApplications: { id: generalCallId },
      magistrat: { id: zola.id },
    });
    const withdrawn = { ...aix, applicationId: crypto.randomUUID(), magistrat: { id: sand.id } };
    await sendApplication(withdrawn);
    await sendApplication({ ...withdrawn, changedAt: '2026-12-04T10:00:00+01:00', status: 'WITHDRAWN' });

    const { data } = await agent.veilleDesPostes.listCourtOfAppealFirstPresidents({
      query: { search: 'Aix en Provence' },
      throwOnError: true,
    });

    expect(data.items.find(({ court }) => court.id === 'CA  AIX EN PROVENCE')?.applicationCount).toBe(2);
  });

  test('should show a member the pool of a court of appeal', async ({
    expect,
    magistratId,
    member,
    publishedCall,
    sendApplication,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['CA  LYON'],
      type: 'SPECIFIC',
    });
    const applicationId = crypto.randomUUID();
    await sendApplication({
      applicationId,
      callForApplications: { id: callId },
      magistrat: { id: magistratId },
      target: { id: 'CA  LYON' },
    });

    const { data: pool } = await member.veilleDesPostes.listCourtPoolApplications({
      path: { courtId: 'CA  LYON' },
      query: { limit: 200 },
      throwOnError: true,
    });

    expect(pool.items.map(({ id }) => id)).toContain(applicationId);
  });

  test('should leave an application to a profiled post out of the pool of its position but name the post in the application', async ({
    agent,
    expect,
    magistratId,
    postsOf,
    publishedCall,
    sendApplication,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: [
        targetPost('COUNSELLOR'),
        targetPost('COUNSELLOR', { precision, profiled: true }),
        targetPost('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
      ],
      type: 'CCASS',
    });
    const targeted = await postsOf(callId);
    const [counsellor, profiledCounsellor, chamberPresident]: [string, string, string] = [
      crypto.randomUUID(),
      crypto.randomUUID(),
      crypto.randomUUID(),
    ];
    const sent = { callForApplications: { id: callId }, magistrat: { id: magistratId } };
    await sendApplication({ ...sent, applicationId: counsellor, target: { id: targeted.get('Conseiller')!.id } });
    await sendApplication({
      ...sent,
      applicationId: profiledCounsellor,
      target: { id: targeted.get('Conseiller (profilé)')!.id },
    });
    await sendApplication({
      ...sent,
      applicationId: chamberPresident,
      target: { id: targeted.get('Président de la chambre sociale')!.id },
    });

    // other scenarios also apply to the counsellors of the Cour de cassation
    const { data } = await agent.veilleDesPostes.listCourtOfCassationPoolApplications({
      path: { position: 'COUNSELLOR' },
      query: { limit: 200 },
      throwOnError: true,
    });
    const opened = await agent.callsForApplications.findApplication({
      path: { applicationId: profiledCounsellor, callId },
      throwOnError: true,
    });

    expect({
      ids: data.items.map(({ id }) => id),
      opened: opened.data.targetPosition,
      post: data.post,
    }).toEqual({
      ids: expect.arrayContaining([counsellor]),
      opened: { label: `Conseiller (profilé) - ${precision}` },
      post: { id: 'COUNSELLOR', label: 'Conseillers de la Cour de cassation' },
    });
    expect(data.items.map(({ id }) => id)).not.toContain(profiledCounsellor);
    expect(data.items.map(({ id }) => id)).not.toContain(chamberPresident);
  });

  test('should count in the tab of a position of the Cour de cassation its applications but not those of its profiled posts', async ({
    agent,
    expect,
    magistratId,
    postsOf,
    publishedCall,
    sendApplication,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: [
        targetPost('REFERENDARY_COUNSELLOR'),
        targetPost('REFERENDARY_COUNSELLOR', { precision, profiled: true }),
      ],
      type: 'CCASS',
    });
    const posts = await postsOf(callId);
    const target = { id: posts.get('Conseiller référendaire')!.id };
    const referendaryCounsellors = async () => {
      const { data } = await agent.veilleDesPostes.listCourtOfCassationHolders({ throwOnError: true });
      return data.positions.find(({ id }) => id === 'REFERENDARY_COUNSELLOR')!.pools[0]!.applicationCount;
    };
    // other scenarios also apply to the referendary counsellors
    const before = await referendaryCounsellors();
    const sent = { callForApplications: { id: callId }, magistrat: { id: magistratId }, target };
    await sendApplication({ ...sent, applicationId: crypto.randomUUID() });
    const withdrawn = { ...sent, applicationId: crypto.randomUUID() };
    await sendApplication(withdrawn);
    await sendApplication({ ...withdrawn, changedAt: '2026-12-04T10:00:00+01:00', status: 'WITHDRAWN' });
    await sendApplication({
      ...sent,
      applicationId: crypto.randomUUID(),
      target: { id: posts.get('Conseiller référendaire (profilé)')!.id },
    });

    expect(await referendaryCounsellors()).toBe(before + 1);
  });

  test('should count and list the applications of a profiled post from one call to the next', async ({
    agent,
    expect,
    magistratId,
    postsOf,
    publishedCall,
    sendApplication,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const form = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'CCASS' as const };
    const first = await publishedCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR'), targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId } = (await postsOf(first)).get('Conseiller (profilé)')!;
    const second = await publishedCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true, profiledPostId })],
    });
    const [inFirst, inSecond, notProfiled]: [string, string, string] = [
      crypto.randomUUID(),
      crypto.randomUUID(),
      crypto.randomUUID(),
    ];
    const magistrat = { id: magistratId };
    await sendApplication({
      applicationId: inFirst,
      callForApplications: { id: first },
      magistrat,
      target: { id: (await postsOf(first)).get('Conseiller (profilé)')!.id },
    });
    await sendApplication({
      applicationId: inSecond,
      callForApplications: { id: second },
      magistrat,
      target: { id: (await postsOf(second)).get('Conseiller (profilé)')!.id },
    });
    await sendApplication({
      applicationId: notProfiled,
      callForApplications: { id: first },
      magistrat,
      target: { id: (await postsOf(first)).get('Conseiller')!.id },
    });

    const { data: holders } = await agent.veilleDesPostes.listCourtOfCassationHolders({ throwOnError: true });
    const { data: pool } = await agent.veilleDesPostes.listCourtOfCassationPoolApplications({
      path: { position: 'COUNSELLOR' },
      query: { limit: 200, profiledPostId: profiledPostId! },
      throwOnError: true,
    });

    expect(
      holders.positions
        .find(({ id }) => id === 'COUNSELLOR')!
        .pools.find(({ profiledPost }) => profiledPost?.id === profiledPostId),
    ).toEqual({ applicationCount: 2, chamber: null, profiledPost: { id: profiledPostId, precision } });
    expect({ ids: pool.items.map(({ id }) => id).toSorted(), post: pool.post }).toEqual({
      ids: [inFirst, inSecond].toSorted(),
      post: { id: profiledPostId, label: `Conseiller (profilé) de la Cour de cassation - ${precision}` },
    });
  });

  test('should not find a profiled post in the pool of another position', async ({
    agent,
    expect,
    postsOf,
    publishedCall,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: [targetPost('COUNSELLOR', { precision: uniquePrecision('chargé de mission'), profiled: true })],
      type: 'CCASS',
    });
    const { profiledPostId } = (await postsOf(callId)).get('Conseiller (profilé)')!;

    const { response } = await agent.veilleDesPostes.listCourtOfCassationPoolApplications({
      path: { position: 'REFERENDARY_COUNSELLOR' },
      query: { profiledPostId: profiledPostId! },
    });

    expect(response?.status).toBe(404);
  });

  test('should not find a profiled post in the pool of a chamber', async ({
    agent,
    expect,
    postsOf,
    publishedCall,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: [targetPost('COUNSELLOR', { precision: uniquePrecision('chargé de mission'), profiled: true })],
      type: 'CCASS',
    });
    const { profiledPostId } = (await postsOf(callId)).get('Conseiller (profilé)')!;

    const { response } = await agent.veilleDesPostes.listCourtOfCassationPoolApplications({
      path: { position: 'COUNSELLOR' },
      query: { chamber: 'SOCIAL', profiledPostId: profiledPostId! },
    });

    expect(response?.status).toBe(404);
  });

  test('should list in the pool of a chamber the applications of its president only', async ({
    agent,
    expect,
    magistratId,
    postsOf,
    publishedCall,
    sendApplication,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: [
        targetPost('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
        targetPost('CHAMBER_PRESIDENT', { chamber: 'CRIMINAL' }),
      ],
      type: 'CCASS',
    });
    const targeted = await postsOf(callId);
    const [social, criminal]: [string, string] = [crypto.randomUUID(), crypto.randomUUID()];
    const sent = { callForApplications: { id: callId }, magistrat: { id: magistratId } };
    await sendApplication({
      ...sent,
      applicationId: social,
      target: { id: targeted.get('Président de la chambre sociale')!.id },
    });
    await sendApplication({
      ...sent,
      applicationId: criminal,
      target: { id: targeted.get('Président de la chambre criminelle')!.id },
    });

    const { data } = await agent.veilleDesPostes.listCourtOfCassationPoolApplications({
      path: { position: 'CHAMBER_PRESIDENT' },
      query: { chamber: 'SOCIAL', limit: 200 },
      throwOnError: true,
    });

    expect({ ids: data.items.map(({ id }) => id), post: data.post }).toEqual({
      ids: expect.arrayContaining([social]),
      post: { id: 'SOCIAL', label: 'Président de la chambre sociale de la Cour de cassation' },
    });
    expect(data.items.map(({ id }) => id)).not.toContain(criminal);
  });

  test('should not find one pool for all the chamber presidents', async ({ agent, expect }) => {
    const { response } = await agent.veilleDesPostes.listCourtOfCassationPoolApplications({
      path: { position: 'CHAMBER_PRESIDENT' },
    });

    expect(response?.status).toBe(404);
  });

  test('should count the applications of each chamber in the tab of the chamber presidents', async ({
    agent,
    expect,
    magistratId,
    postsOf,
    publishedCall,
    sendApplication,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: [targetPost('CHAMBER_PRESIDENT', { chamber: 'THIRD_CIVIL' })],
      type: 'CCASS',
    });
    const target = { id: (await postsOf(callId)).get('Président de la troisième chambre civile')!.id };
    const chambers = async () => {
      const { data } = await agent.veilleDesPostes.listCourtOfCassationHolders({ throwOnError: true });
      return data.positions
        .find(({ id }) => id === 'CHAMBER_PRESIDENT')!
        .pools.map(({ applicationCount, chamber }) => [chamber?.id, applicationCount] as const);
    };
    // other scenarios apply to the chamber presidents too: only the difference counts
    const before = new Map(await chambers());
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: callId },
      magistrat: { id: magistratId },
      target,
    });

    expect(await chambers()).toEqual(
      (['FIRST_CIVIL', 'SECOND_CIVIL', 'THIRD_CIVIL', 'COMMERCIAL', 'SOCIAL', 'CRIMINAL'] as const).map((chamber) => [
        chamber,
        before.get(chamber)! + (chamber === 'THIRD_CIVIL' ? 1 : 0),
      ]),
    );
  });

  test('should count the applications of a judicial court in its row', async ({
    agent,
    expect,
    magistratId,
    publishedCall,
    sendApplication,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  BEZIERS'],
      type: 'SPECIFIC',
    });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: callId },
      magistrat: { id: magistratId },
      target: { id: 'TJ  BEZIERS' },
    });

    const { data } = await agent.veilleDesPostes.listJudicialCourtPresidents({
      query: { search: 'Béziers' },
      throwOnError: true,
    });

    expect(data.items.find(({ court }) => court.id === 'TJ  BEZIERS')?.applicationCount).toBe(1);
  });
});

/** the presidents of the judicial courts are named by the formation of the siège */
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
function vacancyPathOf(row: { magistrat: { id: string; positionId: number } | null }): {
  magistratId: string;
  positionId: number;
} {
  return { magistratId: row.magistrat!.id, positionId: row.magistrat!.positionId };
}

/** the form travels as a JSON part of the multipart body: the generated client types it as the object it holds */
function vacancyForm(form: DeclarePositionVacancyDto['form']): DeclarePositionVacancyDto['form'] {
  return new Blob([JSON.stringify(form)], { type: 'application/json' }) as unknown as DeclarePositionVacancyDto['form'];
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
