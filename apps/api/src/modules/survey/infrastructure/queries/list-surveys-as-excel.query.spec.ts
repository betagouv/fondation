import { parse } from 'node-xlsx';

import type { Clock } from '../../../framework/clock';
import type { ApiConfig } from '../../../framework/config';
import type { Db } from '../../../framework/database';
import { Spreadsheet } from '../../../framework/files';

import { ListSurveysAsExcelQuery } from './list-surveys-as-excel.query';

const MEMBER = {
  debateContribution: 'NEVER',
  manualWorkShare: 'FROM_25_TO_40',
  reviewThoroughness: 'PARTIALLY',
} as const;

type MemberSurvey = ReturnType<typeof memberSurvey>;

function memberSurvey(props: {
  answeredAt: string;
  easeRating?: number;
  satisfactionRating: number;
  userId: string;
}) {
  return {
    answeredAt: new Date(props.answeredAt),
    comment: null,
    easeRating: props.easeRating ?? 3,
    member: MEMBER,
    satisfactionRating: props.satisfactionRating,
    secretariat: null,
    userId: props.userId,
  };
}

async function exportOf(surveys: MemberSurvey[]) {
  const db = { tx: { survey: { findMany: async () => surveys } } } as unknown as Db;
  const clock = { now: () => new Date('2026-10-07T12:00:00Z') } as Clock;
  const config = { isTestEnvironment: false } as ApiConfig;

  const file = await new ListSurveysAsExcelQuery(db, new Spreadsheet(clock, config)).handle();
  const chunks: Buffer[] = [];
  for await (const chunk of file.getStream()) chunks.push(chunk as Buffer);
  const workbook = Buffer.concat(chunks);

  return {
    disposition: file.getHeaders().disposition,
    // under the title and the subtitle, cells as displayed
    sheets: parse<string[]>(workbook, { range: 2, raw: false }),
    titles: parse<string[]>(workbook, { raw: false }).map(({ data }) => data[0]?.[0]),
  };
}

describe('ListSurveysAsExcelQuery', () => {
  it("follows each respondent's answers from one submission to the next, dated in Paris", async () => {
    const {
      sheets: [members],
    } = await exportOf([
      memberSurvey({ answeredAt: '2026-06-01T10:00:00Z', satisfactionRating: 4, userId: 'alice' }),
      memberSurvey({ answeredAt: '2026-07-01T10:00:00Z', satisfactionRating: 5, userId: 'bob' }),
      memberSurvey({
        answeredAt: '2026-10-01T22:30:00Z',
        easeRating: 4,
        satisfactionRating: 7,
        userId: 'alice',
      }),
    ]);

    expect(members!.data.map((row) => [row[0], row[1], row[2], row[3], row[4], row[9]])).toEqual([
      [
        'Répondant',
        'Envoi n°',
        'Rempli le',
        'Facilité (1 à 5)',
        'Satisfaction (1 à 10)',
        'Réponses modifiées',
      ],
      ['1', '1', '01/06/2026', '3', '4', undefined],
      ['1', '2', '02/10/2026', '4', '7', 'Facilité (1 à 5) : 3 → 4 (+1)\nSatisfaction (1 à 10) : 4 → 7 (+3)'],
      ['2', '1', '01/07/2026', '3', '5', undefined],
    ]);
  });

  it('writes a titled tab per questionnaire, saying so when nobody answered it', async () => {
    const { disposition, sheets, titles } = await exportOf([
      memberSurvey({ answeredAt: '2026-06-01T10:00:00Z', satisfactionRating: 4, userId: 'alice' }),
    ]);

    expect(disposition).toContain('"avis-utilisateurs-2026-10-07.xlsx"');
    expect(sheets.map(({ name }) => name)).toEqual(['Membres', 'Secrétariat général']);
    expect(titles).toEqual([
      'Avis des utilisateurs · Membres',
      'Avis des utilisateurs · Secrétariat général',
    ]);
    expect(sheets[1]!.data[1]).toEqual(["Aucune réponse pour l'instant"]);
  });
});
