import type { ListedMembreSessionRapportsDto } from '@api/types';

export type MembreRapport = ListedMembreSessionRapportsDto['items'][number]['rapport'];

export class MembreRapports {
  private constructor(private readonly rapportsByPropositionId: ReadonlyMap<string, MembreRapport>) {}

  static fromRapports(items: ListedMembreSessionRapportsDto['items']): MembreRapports {
    return new MembreRapports(new Map(items.map(({ propositionId, rapport }) => [propositionId, rapport])));
  }

  get assignedPropositionsCount(): number {
    return this.rapportsByPropositionId.size;
  }

  rapportFor(propositionId: string): MembreRapport | undefined {
    return this.rapportsByPropositionId.get(propositionId);
  }
}
