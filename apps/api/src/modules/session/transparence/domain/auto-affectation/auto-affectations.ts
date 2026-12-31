import { Logger } from '@nestjs/common';

import { AutoAffectationMembre } from './auto-affectation-membre';
import { AutoAffectationMembreCollection } from './auto-affectation-membre-collection';
import { AutoAffectationProposition } from './auto-affectation-proposition';

export class AutoAffectations {
  private readonly logger = new Logger(AutoAffectations.name);

  private constructor(
    private readonly membres: AutoAffectationMembreCollection,
    private readonly propositions: IteratorObject<readonly AutoAffectationProposition[]>,
    /** handed back to the affectation, which refuses a non affectable membre whatever the caller */
    readonly membreDeporteIdsByProposition: ReadonlyMap<string, ReadonlySet<string>>,
    readonly magistratExcludedMembreIdsByProposition: ReadonlyMap<string, ReadonlySet<string>>,
  ) {
    /* istanbul ignore next */
    if (process.env.NODE_ENV === 'test' || process.env.CI) {
      this.logger.localInstance.setLogLevels?.([]);
    }
  }

  static from(props: {
    membres: readonly AutoAffectationMembre[];
    propositions: readonly AutoAffectationProposition[];
  }): AutoAffectations {
    return new AutoAffectations(
      new AutoAffectationMembreCollection(props.membres),
      AutoAffectationProposition.group(props.propositions),
      new Map(props.propositions.map(({ id, membreDeporteIds }) => [id, membreDeporteIds])),
      new Map(
        props.propositions.map(({ id, magistratExcludedMembreIds }) => [id, magistratExcludedMembreIds]),
      ),
    );
  }

  distribute(): {
    propositionId: string;
    rapporteurIds: readonly string[];
  }[] {
    const result = this.propositions.flatMap((propositions) => this.membres.affect(propositions)).toArray();
    this.logger.debug(`${result.length} affectations made`);
    return result;
  }
}
