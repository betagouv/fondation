import type { FormationEnum } from '../../shared/formation.enum';

type Affectation = { propositionId: string; rapporteurId: string };
export type SessionRapport = Affectation & {
  createdAt: Date;
  hasContent: boolean;
  id: string;
  isDeleted: boolean;
};

export class RapportsCreated {
  constructor(
    readonly sessionId: string,
    readonly formation: FormationEnum,
    readonly affectations: readonly Affectation[],
  ) {}
}

export class RapportsRestored {
  constructor(readonly rapportIds: readonly string[]) {}
}

export class RapportsDeleted {
  constructor(readonly rapportIds: readonly string[]) {}
}

export type SessionRapportsEvent = RapportsCreated | RapportsDeleted | RapportsRestored;

const keyOf = (affectation: Affectation) => `${affectation.propositionId}:${affectation.rapporteurId}`;

/**
 * a published affectation gives each rapporteur a rapport. The rapport of a rapporteur taken off a proposition is
 * only marked deleted: it comes back if they are affected again
 *
 * Older publications left several deleted rapports: the one holding content comes back first, else the latest
 */
export class SessionRapports {
  readonly #messages: SessionRapportsEvent[] = [];

  private constructor(
    readonly sessionId: string,
    private readonly rapports: readonly SessionRapport[],
  ) {}

  get messages(): readonly SessionRapportsEvent[] {
    return this.#messages;
  }

  static from(props: { rapports: readonly SessionRapport[]; sessionId: string }): SessionRapports {
    return new SessionRapports(props.sessionId, props.rapports);
  }

  syncWith(command: { affectations: readonly Affectation[]; formation: FormationEnum }): void {
    const affected = new Map(command.affectations.map((affectation) => [keyOf(affectation), affectation]));
    const rapportsByKey = Map.groupBy(this.rapports, keyOf);
    const deletedIds: string[] = [];
    const restoredIds: string[] = [];
    const missing: Affectation[] = [];

    for (const [key, affectation] of affected) {
      const rapports = rapportsByKey.get(key) ?? [];
      if (rapports.some(({ isDeleted }) => !isDeleted)) continue;

      const restorable = rapports.toSorted(
        (a, b) =>
          Number(b.hasContent) - Number(a.hasContent) || b.createdAt.getTime() - a.createdAt.getTime(),
      )[0];
      if (restorable) restoredIds.push(restorable.id);
      else missing.push(affectation);
    }

    for (const rapport of this.rapports) {
      if (!rapport.isDeleted && !affected.has(keyOf(rapport))) deletedIds.push(rapport.id);
    }

    if (restoredIds.length > 0) this.#messages.push(new RapportsRestored(restoredIds));
    if (deletedIds.length > 0) this.#messages.push(new RapportsDeleted(deletedIds));
    if (missing.length > 0) {
      this.#messages.push(new RapportsCreated(this.sessionId, command.formation, missing));
    }
  }
}
