import type { Publishable } from './publication';

type Affectation = { nominationFileId: string; rapporteurId: string };

// the membres read rapporteurs per file: the order or the version number of a draft changes nothing for them
export class PublishableAffectations implements Publishable<PublishableAffectations> {
  private constructor(private readonly keys: ReadonlySet<string>) {}

  static from(affectations: readonly Affectation[]): PublishableAffectations {
    return new PublishableAffectations(
      new Set(
        affectations.map(({ nominationFileId, rapporteurId }) => `${nominationFileId}/${rapporteurId}`),
      ),
    );
  }

  equals(other: PublishableAffectations): boolean {
    return this.keys.size === other.keys.size && [...this.keys].every((key) => other.keys.has(key));
  }

  // the first publication opens the session to the membres, whether it has rapporteurs or not
  waitsForAFirstPublication(): boolean {
    return true;
  }
}
