import type { ListedMembreSessionReportsDto } from '@api/types';

export type MembreReport = ListedMembreSessionReportsDto['items'][number]['report'];

export class MembreReports {
  private constructor(private readonly reportsByNominationFileId: ReadonlyMap<string, MembreReport>) {}

  static fromReports(items: ListedMembreSessionReportsDto['items']): MembreReports {
    return new MembreReports(
      new Map(items.map(({ nominationFileId, report }) => [nominationFileId, report])),
    );
  }

  get assignedFilesCount(): number {
    return this.reportsByNominationFileId.size;
  }

  reportFor(nominationFileId: string): MembreReport | undefined {
    return this.reportsByNominationFileId.get(nominationFileId);
  }
}
