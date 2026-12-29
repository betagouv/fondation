import type { ListedMembreSessionRapportsDto } from '@api/types';

export type MembreRapport = ListedMembreSessionRapportsDto['items'][number]['rapport'];

export class MembreRapports {
  private constructor(private readonly rapportsByNominationFileId: ReadonlyMap<string, MembreRapport>) {}

  static fromRapports(items: ListedMembreSessionRapportsDto['items']): MembreRapports {
    return new MembreRapports(
      new Map(items.map(({ nominationFileId, rapport }) => [nominationFileId, rapport])),
    );
  }

  get assignedFilesCount(): number {
    return this.rapportsByNominationFileId.size;
  }

  rapportFor(nominationFileId: string): MembreRapport | undefined {
    return this.rapportsByNominationFileId.get(nominationFileId);
  }
}
