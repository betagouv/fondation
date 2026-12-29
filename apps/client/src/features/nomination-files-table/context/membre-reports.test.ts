import { describe, expect, it } from 'vitest';

import { MembreReports, type MembreReport } from './membre-reports';

const listed = (nominationFileId: string, report: MembreReport) => ({
  name: 'KOFFI Aminata',
  nominationFileId,
  number: 1,
  report,
});

describe('MembreReports', () => {
  it('finds the report of a nomination file', () => {
    const model = MembreReports.fromReports([
      listed('file-1', { id: 'report-1', state: 'IN_PROGRESS' }),
      listed('file-2', { id: 'report-2', state: 'NEW' }),
    ]);

    expect(model.reportFor('file-2')).toEqual({ id: 'report-2', state: 'NEW' });
  });

  it('has no report for a file the membre does not report on', () => {
    const model = MembreReports.fromReports([listed('file-1', { id: 'report-1', state: 'IN_PROGRESS' })]);

    expect(model.reportFor('file-2')).toBeUndefined();
  });

  it('has no report when the membre reports on nothing', () => {
    const model = MembreReports.fromReports([]);

    expect(model.reportFor('file-1')).toBeUndefined();
  });
});
