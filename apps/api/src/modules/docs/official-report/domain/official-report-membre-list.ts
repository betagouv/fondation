import { byProtocolOrder } from '../../../shared/protocol-order';

import { OfficialReportMembre } from './official-report-membre';

export class OfficialReportMembresList {
  private constructor(readonly membres: Map<string, OfficialReportMembre>) {}

  toSortedArray(): readonly OfficialReportMembre[] {
    return this.membres.values().toArray().sort(byProtocolOrder);
  }

  map<U>(mapper: (value: OfficialReportMembre) => U): U[] {
    return this.membres.values().toArray().map(mapper);
  }

  equals(other: OfficialReportMembresList): boolean {
    if (this.membres.size !== other.membres.size) return false;

    for (const [id, membre] of this.membres) {
      if (other.membres.get(id)?.isAbsent !== membre.isAbsent) return false;
    }

    return true;
  }

  /** a membre recorded at the meeting stays once no longer offered (deactivated since, or moved to another formation) */
  keepingRecorded(recorded: OfficialReportMembresList): OfficialReportMembresList {
    const kept = recorded.membres.entries().filter(([id]) => !this.membres.has(id));
    return new OfficialReportMembresList(new Map([...this.membres, ...kept]));
  }

  static from(membres: readonly OfficialReportMembre[]) {
    let presentCount = 0;
    const map = new Map<string, OfficialReportMembre>();

    for (const membre of membres) {
      if (!membre.isAbsent) presentCount += 1;

      map.set(membre.id, membre);
    }

    if (presentCount === 0) {
      throw new EmptyMembresList();
    }

    return new OfficialReportMembresList(map);
  }
}

export class EmptyMembresList extends Error {}
