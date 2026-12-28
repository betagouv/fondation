import { Inject, Injectable, StreamableFile } from '@nestjs/common';
import { type Alignment, type Cell, type Font, Workbook, type Worksheet } from 'exceljs';

import { DateOnly } from '../../../utils/date-only';
import { frenchDate } from '../../../utils/french-date';
import type { TimeOnly } from '../../../utils/time-only';
import { unaccent } from '../../../utils/unaccent';
import { Clock } from '../clock';
import { API_CONFIG_TOKEN, ApiConfig } from '../config';

import { contentDisposition } from './content-disposition';
import { FILE_MIME_TYPES } from './mime-type';

export type ColumnOf<T> = {
  label: string;
  /** zebra stripes count the visible rows on the first required column: none of its cells may be empty */
  required?: true;
  width: number;
} & (
  | {
      type: 'date';
      valueOf: (row: T) => DateOnly | null;
      /** written as text in place of a missing date that means something, such as an audition to schedule */
      whenEmpty?: string;
    }
  | { type: 'number'; valueOf: (row: T) => number | null }
  | { type: 'time'; valueOf: (row: T) => TimeOnly | null }
  | { type: 'longText' | 'text'; valueOf: (row: T) => readonly string[] | string | null }
);

export type SheetOf<T> = {
  columns: readonly [ColumnOf<T>, ...ColumnOf<T>[]];
  count: { one: string; other: string };
  emptyText: string;
  filters?: readonly { label: string; value: string }[];
  /** the name of the tab */
  name: string;
  rows: readonly T[];
  title: { context?: string; subject: string };
};

/** a sheet whose columns were checked against its rows by `Spreadsheet.sheet` */
export interface Sheet {
  readonly addTo: (workbook: Workbook, exportedAt: ExportedAt) => void;
}

type ExportedAt = { now: Date; today: DateOnly };

const FONT = { name: 'Arial', size: 11 } satisfies Partial<Font>;
const BLUE_FRANCE = 'FF000091';
const GREY_TEXT = 'FF666666';
const HEADER_FILL = 'FFEEEEEE';
const STRIPE_FILL = 'FFF6F6F6';

/** how much wider a character of the title is (bold 14) than those the widths of the columns count (11) */
const TITLE_CHARACTER_WIDTH = 1.4;
const TITLE_LINE_HEIGHT = 18;

const TITLE_ROW = 1;
const SUBTITLE_ROW = 2;
const HEADER_ROW = 3;
const FIRST_DATA_ROW = 4;

const SHEET_NAME_MAX_LENGTH = 31;
const SHEET_NAME_FORBIDDEN = /[[\]:*?/\\]/g;

const parisTime = new Intl.DateTimeFormat('fr', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

@Injectable()
export class Spreadsheet {
  constructor(
    private readonly clock: Clock,
    @Inject(API_CONFIG_TOKEN) private readonly config: ApiConfig,
  ) {}

  static sheet<T>(sheet: SheetOf<T>): Sheet {
    return { addTo: (workbook, exportedAt) => new SheetWriter(workbook, sheet).write(exportedAt) };
  }

  /**
   * @param props.fileName slugified and joined, then dated:
   *   `['Dossiers nomination', 'Transparence d’été', 'Siège']` → `dossiers-nomination-transparence-d-ete-siege-2026-12-09.xlsx`
   */
  async toFile(props: {
    fileName: readonly [string, ...string[]];
    sheets: readonly [Sheet, ...Sheet[]];
  }): Promise<StreamableFile> {
    const now = this.clock.now();
    const today = DateOnly.fromInstantInParis(now);

    const workbook = new Workbook();
    for (const sheet of props.sheets) sheet.addTo(workbook, { now, today });

    const buffer = await workbook.xlsx.writeBuffer();
    return new StreamableFile(Buffer.from(buffer), {
      disposition: contentDisposition({ download: true, name: this.fileName(props.fileName, today) }),
      type: FILE_MIME_TYPES.xlsx,
    });
  }

  private fileName(fileName: readonly string[], today: DateOnly): string {
    const { day, month, year } = today.toJson();
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const parts = fileName.map((part) =>
      unaccent(part)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
    );

    return `${this.config.isTestEnvironment ? 'TEST-' : ''}${[...parts, date].join('-')}.xlsx`;
  }
}

class SheetWriter<T> {
  private readonly worksheet: Worksheet;

  constructor(
    workbook: Workbook,
    private readonly sheet: SheetOf<T>,
  ) {
    this.worksheet = workbook.addWorksheet(
      sheet.name.replace(SHEET_NAME_FORBIDDEN, ' ').slice(0, SHEET_NAME_MAX_LENGTH),
    );
  }

  write(exportedAt: ExportedAt): void {
    this.setUpPage(exportedAt);
    this.writeTitle();
    this.writeSubtitle(exportedAt);
    this.writeHeader();
    if (this.sheet.rows.length) this.writeRows();
    else this.writeEmpty();
  }

  private setUpPage({ today }: ExportedAt): void {
    const footerFont = `&"${FONT.name},Normal"&${FONT.size}`;
    this.worksheet.headerFooter.oddFooter = `&L${footerFont}Fondation · exporté le ${frenchDate(today)}&R${footerFont}Page &P / &N`;
    Object.assign(this.worksheet.pageSetup, {
      fitToHeight: 0,
      fitToPage: true,
      fitToWidth: 1,
      // Excel's "Narrow" margins, in inches
      margins: { bottom: 0.75, footer: 0.3, header: 0.3, left: 0.25, right: 0.25, top: 0.75 },
      orientation: 'landscape',
      paperSize: 9,
      printTitlesRow: `${HEADER_ROW}:${HEADER_ROW}`,
    } satisfies Partial<Worksheet['pageSetup']>);
    this.worksheet.views = [{ state: 'frozen', ySplit: HEADER_ROW }];
    this.worksheet.columns = this.sheet.columns.map(({ width }) => ({ width }));
  }

  private writeTitle(): void {
    const { context, subject } = this.sheet.title;
    const cell = this.mergedCell(TITLE_ROW);
    cell.value = context ? `${subject} · ${context}` : subject;
    cell.font = { ...FONT, bold: true, color: { argb: BLUE_FRANCE }, size: 14 };
    cell.alignment = { vertical: 'middle', wrapText: true };
    // Excel does not fit the height of a row to a merged cell
    const width = this.sheet.columns.reduce((total, column) => total + column.width, 0);
    const lines = Math.ceil(cell.text.length / (width / TITLE_CHARACTER_WIDTH));
    this.worksheet.getRow(TITLE_ROW).height = 24 + (lines - 1) * TITLE_LINE_HEIGHT;
  }

  private writeSubtitle({ now, today }: ExportedAt): void {
    const count = this.sheet.rows.length;
    const noun =
      new Intl.PluralRules('fr').select(count) === 'one' ? this.sheet.count.one : this.sheet.count.other;
    const exportedAt = `Exporté le ${frenchDate(today)} à ${parisTime.format(now).replace(':', ' h ')} (heure de Paris)`;
    const filters = (this.sheet.filters ?? []).map(({ label, value }) => `${label} : ${value}`);

    const cell = this.mergedCell(SUBTITLE_ROW);
    cell.value = [`${count} ${noun}`, exportedAt, ...filters].join(' · ');
    cell.font = { ...FONT, color: { argb: GREY_TEXT } };
  }

  private writeHeader(): void {
    const row = this.worksheet.getRow(HEADER_ROW);
    this.sheet.columns.forEach((column, index) => {
      const cell = row.getCell(index + 1);
      cell.value = column.label;
      cell.alignment = { ...alignmentOf(column), wrapText: true };
      cell.fill = { fgColor: { argb: HEADER_FILL }, pattern: 'solid', type: 'pattern' };
      cell.font = { ...FONT, bold: true };
    });
    this.worksheet.autoFilter = {
      from: { column: 1, row: HEADER_ROW },
      to: { column: this.sheet.columns.length, row: HEADER_ROW + this.sheet.rows.length },
    };
  }

  private writeRows(): void {
    this.sheet.rows.forEach((item, rowIndex) => {
      const row = this.worksheet.getRow(FIRST_DATA_ROW + rowIndex);
      this.sheet.columns.forEach((column, index) => {
        const cell = row.getCell(index + 1);
        cell.font = FONT;
        cell.alignment = { ...alignmentOf(column), wrapText: column.type === 'longText' };

        if (column.type === 'date') {
          const date = column.valueOf(item);
          cell.value = date?.toDate() ?? column.whenEmpty ?? null;
          cell.numFmt = 'dd/mm/yyyy';
        } else if (column.type === 'number') {
          cell.value = column.valueOf(item);
        } else if (column.type === 'time') {
          const time = column.valueOf(item);
          // Excel holds a time of day as a fraction of a day
          cell.value = time && (time.hours * 3600 + time.minutes * 60 + time.seconds) / 86_400;
          cell.numFmt = 'hh:mm';
        } else {
          const value = column.valueOf(item);
          if (typeof value === 'string' || value === null) {
            cell.value = value || null;
          } else {
            // One value per line: a list joined by commas cannot be read back
            cell.value = value.join('\n') || null;
            if (value.length > 1) cell.alignment = { ...cell.alignment, wrapText: true };
          }
        }
      });
    });

    this.stripe();
  }

  /** stays right once filtered or sorted, unlike a fill per row; an Excel table would bring its own themes, not the DSFR */
  private stripe(): void {
    const required = this.sheet.columns.findIndex((column) => column.required);
    if (required === -1)
      throw new Error(`${this.sheet.title.subject}: no required column to stripe the rows on`);

    const letter = this.worksheet.getColumn(required + 1).letter;
    const lastRow = FIRST_DATA_ROW + this.sheet.rows.length - 1;
    const lastLetter = this.worksheet.getColumn(this.sheet.columns.length).letter;
    this.worksheet.addConditionalFormatting({
      ref: `A${FIRST_DATA_ROW}:${lastLetter}${lastRow}`,
      rules: [
        {
          formulae: [`MOD(SUBTOTAL(3,$${letter}$${FIRST_DATA_ROW}:$${letter}${FIRST_DATA_ROW}),2)=0`],
          priority: 1,
          style: { fill: { bgColor: { argb: STRIPE_FILL }, pattern: 'solid', type: 'pattern' } },
          type: 'expression',
        },
      ],
    });
  }

  private writeEmpty(): void {
    const cell = this.mergedCell(FIRST_DATA_ROW);
    cell.value = this.sheet.emptyText;
    cell.font = { ...FONT, color: { argb: GREY_TEXT }, italic: true };
  }

  private mergedCell(row: number): Cell {
    this.worksheet.mergeCells(row, 1, row, this.sheet.columns.length);
    return this.worksheet.getCell(row, 1);
  }
}

function alignmentOf<T>(column: ColumnOf<T>): Partial<Alignment> {
  return column.type === 'date' || column.type === 'number' || column.type === 'time'
    ? { horizontal: 'center', vertical: 'top' }
    : { vertical: 'top' };
}
