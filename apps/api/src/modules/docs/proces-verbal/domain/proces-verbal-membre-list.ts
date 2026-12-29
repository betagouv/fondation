import { byProtocolOrder } from '../../../shared/protocol-order';

import { ProcesVerbalMembre } from './proces-verbal-membre';

export class ProcesVerbalMembresList {
  private constructor(readonly membres: Map<string, ProcesVerbalMembre>) {}

  toSortedArray(): readonly ProcesVerbalMembre[] {
    return this.membres.values().toArray().sort(byProtocolOrder);
  }

  map<U>(mapper: (value: ProcesVerbalMembre) => U): U[] {
    return this.membres.values().toArray().map(mapper);
  }

  equals(other: ProcesVerbalMembresList): boolean {
    if (this.membres.size !== other.membres.size) return false;

    for (const [id, membre] of this.membres) {
      if (other.membres.get(id)?.isAbsent !== membre.isAbsent) return false;
    }

    return true;
  }

  /** a membre recorded at the meeting stays once no longer offered (deactivated since, or moved to another formation) */
  keepingRecorded(recorded: ProcesVerbalMembresList): ProcesVerbalMembresList {
    const kept = recorded.membres.entries().filter(([id]) => !this.membres.has(id));
    return new ProcesVerbalMembresList(new Map([...this.membres, ...kept]));
  }

  static from(membres: readonly ProcesVerbalMembre[]) {
    let presentCount = 0;
    const map = new Map<string, ProcesVerbalMembre>();

    for (const membre of membres) {
      if (!membre.isAbsent) presentCount += 1;

      map.set(membre.id, membre);
    }

    if (presentCount === 0) {
      throw new EmptyMembresList();
    }

    return new ProcesVerbalMembresList(map);
  }
}

export class EmptyMembresList extends Error {}
