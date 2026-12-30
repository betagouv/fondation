import { parse } from 'node-xlsx';

export type ExportedSheet = {
  name: string;
  rows: Record<string, string>[];
  subtitle: string;
  title: string;
};

/**
 * a title, a subtitle, then the header on the third row. Cells are read as displayed: `'07/05/2026'` for a date,
 * `'7'` for a number
 */
export function sheetsOf(data: unknown): ExportedSheet[] {
  return parse<string[]>(Buffer.from(data as ArrayBuffer), { raw: false }).map(
    ({ data: [[title = ''] = [], [subtitle = ''] = [], header = [], ...rows], name }) => ({
      name,
      rows: rows.map((row) => Object.fromEntries(header.map((label, column) => [label, row[column] ?? '']))),
      subtitle,
      title,
    }),
  );
}
