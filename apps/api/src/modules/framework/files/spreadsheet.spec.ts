import { type ConditionalFormattingOptions, Workbook, type Worksheet } from 'exceljs';

import { DateOnly } from '../../../utils/date-only';
import type { TimeOnly } from '../../../utils/time-only';
import type { Clock } from '../clock';
import type { ApiConfig } from '../config';

import { type Sheet, Spreadsheet } from './spreadsheet';

type Row = {
  heardAt?: TimeOnly;
  name: string;
  number: number | null;
  observants: string[];
  receivedOn: DateOnly | null;
};

function sheetOf(rows: Row[], props: { context?: string; name?: string } = {}): Sheet {
  return Spreadsheet.sheet({
    columns: [
      { label: 'N°', type: 'number', valueOf: (row) => row.number, width: 8 },
      { label: 'Magistrat', required: true, type: 'text', valueOf: (row) => row.name, width: 20 },
      { label: 'Observants', type: 'text', valueOf: (row) => row.observants, width: 20 },
      { label: 'Reçu le', type: 'date', valueOf: (row) => row.receivedOn, width: 12 },
      { label: 'Heure', type: 'time', valueOf: (row) => row.heardAt ?? null, width: 8 },
    ],
    count: { one: 'dossier', other: 'dossiers' },
    emptyText: 'Aucun dossier dans cette session',
    filters: [{ label: 'Formation', value: 'Siège' }],
    name: props.name ?? 'Dossiers de nomination',
    rows,
    title: { context: props.context ?? "Transparence d'été", subject: 'Dossiers de nomination' },
  });
}

async function exportOf(
  sheets: readonly [Sheet, ...Sheet[]],
  props: { isTestEnvironment?: boolean; now?: string } = {},
) {
  const clock = { now: () => new Date(props.now ?? '2026-12-09T13:32:00Z') } as Clock;
  const config = { isTestEnvironment: props.isTestEnvironment ?? false } as ApiConfig;
  const file = await new Spreadsheet(clock, config).toFile({
    fileName: ['Dossiers nomination', "Transparence d'été", 'Siège'],
    sheets,
  });

  const chunks: Buffer[] = [];
  for await (const chunk of file.getStream()) chunks.push(chunk as Buffer);
  const workbook = new Workbook();
  await workbook.xlsx.load(Buffer.concat(chunks) as unknown as ArrayBuffer);
  return {
    disposition: file.getHeaders().disposition,
    sheet: workbook.worksheets[0] as Worksheet,
    sheets: workbook.worksheets,
  };
}

describe('Spreadsheet', () => {
  it('titles the sheet, counts its rows and says when and how it was filtered', async () => {
    const { sheet } = await exportOf([
      sheetOf([
        { name: 'DUPONT Jean', number: 1, observants: [], receivedOn: null },
        { name: 'MARTIN Léa', number: 2, observants: [], receivedOn: null },
      ]),
    ]);

    expect(sheet.getCell('A1').value).toBe("Dossiers de nomination · Transparence d'été");
    expect(sheet.getCell('A2').value).toBe(
      '2 dossiers · Exporté le 09/12/2026 à 14 h 32 (heure de Paris) · Formation : Siège',
    );
    expect(sheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 3 });
    expect(sheet.autoFilter).toBe('A3:E5');
  });

  it('gives a title longer than the sheet the height of its lines', async () => {
    const short = await exportOf([sheetOf([])]);
    // the columns are 68 characters wide in 11, about 48 in the size of the title
    const long = await exportOf([sheetOf([], { context: 'a'.repeat(70) })]);

    expect([short.sheet.getRow(1).height, long.sheet.getRow(1).height]).toEqual([24, 42]);
    expect(long.sheet.getCell('A1').alignment.wrapText).toBe(true);
  });

  it('writes numbers, calendar dates, times of day and one value of a list per line', async () => {
    const { sheet } = await exportOf([
      sheetOf([
        {
          heardAt: { hours: 9, minutes: 30, seconds: 0 },
          name: 'DUPONT Jean',
          number: 7,
          observants: ['Ana', 'Bob'],
          receivedOn: new DateOnly(2026, 3, 12),
        },
      ]),
    ]);

    expect(sheet.getCell('A4').value).toBe(7);
    expect(sheet.getCell('C4').value).toBe('Ana\nBob');
    expect(sheet.getCell('D4').value).toEqual(new Date('2026-03-12T00:00:00Z'));
    expect(sheet.getCell('D4').numFmt).toBe('dd/mm/yyyy');
    // a time of day is a fraction of a day in Excel, read back as a time on its epoch
    expect(sheet.getCell('E4').value).toEqual(new Date('1899-12-30T09:30:00Z'));
    expect(sheet.getCell('E4').numFmt).toBe('hh:mm');
  });

  it('prints in Arial 11, the title in 14, and centres the numbers, the dates and the times', async () => {
    const { sheet } = await exportOf([
      sheetOf([
        {
          heardAt: { hours: 14, minutes: 0, seconds: 0 },
          name: 'DUPONT Jean',
          number: 7,
          observants: ['Ana'],
          receivedOn: new DateOnly(2026, 3, 12),
        },
      ]),
    ]);

    expect(sheet.headerFooter.oddFooter).toBe(
      '&L&"Arial,Normal"&11Fondation · exporté le 09/12/2026&R&"Arial,Normal"&11Page &P / &N',
    );
    expect(sheet.getCell('A1').font).toMatchObject({ name: 'Arial', size: 14 });
    for (const address of ['A2', 'A3', 'A4', 'B4', 'C4', 'D4']) {
      expect(sheet.getCell(address).font).toMatchObject({ name: 'Arial', size: 11 });
    }
    expect(
      ['A3', 'A4', 'B4', 'C4', 'D3', 'D4', 'E3', 'E4'].map(
        (address) => sheet.getCell(address).alignment.horizontal,
      ),
    ).toEqual(['center', 'center', undefined, undefined, 'center', 'center', 'center', 'center']);
  });

  it('stripes every other visible row by counting the rows of the required column', async () => {
    const { sheet } = await exportOf([
      sheetOf([
        { name: 'DUPONT Jean', number: 1, observants: [], receivedOn: null },
        { name: 'MARTIN Léa', number: 2, observants: [], receivedOn: null },
      ]),
    ]);

    // read back by exceljs, though left out of its types
    const { conditionalFormattings } = sheet as Worksheet & {
      conditionalFormattings: ConditionalFormattingOptions[];
    };
    expect(conditionalFormattings).toEqual([
      {
        ref: 'A4:E5',
        rules: [expect.objectContaining({ formulae: ['MOD(SUBTOTAL(3,$B$4:$B4),2)=0'], type: 'expression' })],
      },
    ]);
  });

  it('refuses to stripe rows without a required column', async () => {
    const sheet = Spreadsheet.sheet<Row>({
      columns: [{ label: 'Magistrat', type: 'text', valueOf: (row) => row.name, width: 20 }],
      count: { one: 'dossier', other: 'dossiers' },
      emptyText: 'Aucun dossier',
      name: 'Dossiers',
      rows: [{ name: 'DUPONT Jean', number: 1, observants: [], receivedOn: null }],
      title: { subject: 'Dossiers' },
    });

    await expect(exportOf([sheet])).rejects.toThrow('Dossiers: no required column to stripe the rows on');
  });

  it('leaves the cell of an empty list empty', async () => {
    const { sheet } = await exportOf([
      sheetOf([{ name: 'DUPONT Jean', number: null, observants: [], receivedOn: null }]),
    ]);

    expect(sheet.getCell('A4').value).toBeNull();
    expect(sheet.getCell('C4').value).toBeNull();
    expect(sheet.getCell('E4').value).toBeNull();
  });

  it('writes the text of a missing date that means something', async () => {
    const sheet = Spreadsheet.sheet<Row>({
      columns: [
        { label: 'Magistrat', required: true, type: 'text', valueOf: (row) => row.name, width: 20 },
        {
          label: 'Date',
          type: 'date',
          valueOf: (row) => row.receivedOn,
          whenEmpty: 'À programmer',
          width: 12,
        },
      ],
      count: { one: 'audition', other: 'auditions' },
      emptyText: 'Aucune audition',
      name: 'Auditions',
      rows: [
        { name: 'DUPONT Jean', number: null, observants: [], receivedOn: null },
        { name: 'MARTIN Léa', number: null, observants: [], receivedOn: new DateOnly(2026, 3, 12) },
      ],
      title: { subject: 'Auditions' },
    });

    const { sheet: written } = await exportOf([sheet]);

    expect(written.getCell('B4').value).toBe('À programmer');
    expect(written.getCell('B5').value).toEqual(new Date('2026-03-12T00:00:00Z'));
  });

  it('says so when there is nothing to export', async () => {
    const { sheet } = await exportOf([sheetOf([])]);

    expect(sheet.getCell('A2').value).toBe(
      '0 dossier · Exporté le 09/12/2026 à 14 h 32 (heure de Paris) · Formation : Siège',
    );
    expect(sheet.getCell('A4').value).toBe('Aucun dossier dans cette session');
  });

  it('writes each sheet in its own tab, titled and counted on its own', async () => {
    const { sheets } = await exportOf([
      sheetOf([{ name: 'DUPONT Jean', number: 1, observants: [], receivedOn: null }], { name: 'Siège' }),
      sheetOf([], { name: 'Parquet' }),
    ]);

    expect(sheets.map(({ name }) => name)).toEqual(['Siège', 'Parquet']);
    expect(sheets.map((sheet) => sheet.getCell('A2').text.split(' · ')[0])).toEqual([
      '1 dossier',
      '0 dossier',
    ]);
    expect(sheets[1]!.getCell('A4').value).toBe('Aucun dossier dans cette session');
  });
  it('dates the file name on the Paris calendar and marks the test environment', async () => {
    const { disposition } = await exportOf([sheetOf([])], {
      isTestEnvironment: true,
      now: '2026-12-08T23:30:00Z',
    });

    expect(disposition).toContain(
      'filename="TEST-dossiers-nomination-transparence-d-ete-siege-2026-12-09.xlsx"',
    );
  });
});
