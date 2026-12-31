import { Logger } from '@nestjs/common';

import { AffectableMembre, AutoAffectationMembre } from './auto-affectation-membre';
import { AutoAffectationProposition } from './auto-affectation-proposition';

/** sorted list of AutoAffectationMembre */
export class AutoAffectationMembreCollection {
  private readonly logger = new Logger(AutoAffectationMembreCollection.name);

  constructor(readonly membres: readonly AutoAffectationMembre[]) {
    /* istanbul ignore next */
    if (process.env.NODE_ENV === 'test' || process.env.CI) {
      this.logger.localInstance.setLogLevels?.([]);
    }
  }

  affect(
    gradedPropositions: readonly AutoAffectationProposition[],
  ): { propositionId: string; rapporteurIds: string[] }[] {
    this.logger.debug(`Got ${this.membres.length} membres in formation ${this.membres[0]?.formation}`);

    const membres = this.prepareMembers(gradedPropositions);

    const propositions = gradedPropositions.filter((proposition) =>
      membres.some((membre) => membre.canReportOn(proposition)),
    );
    if (gradedPropositions.length !== propositions.length) {
      this.logger.warn(`Excluded ${gradedPropositions.length - propositions.length} files`);
    }

    for (
      let i = 0, attempts = 0;
      i < membres.length && propositions.length > 0 && attempts < 3;
      (i = (i + 1) % membres.length) || (++attempts && this.logger.debug(`${attempts}th files pass`))
    ) {
      const membre = membres[i];
      /* istanbul ignore next */
      if (!membre) continue;

      const chunk = propositions.splice(0, membre.take);

      if (membre.canReportOn(chunk)) {
        membre.affect(chunk);
        continue;
      }

      this.logger.warn(`Juridiction exclusion`);
      const otherMembres = ([] as AffectableMembre[]).concat(
        membres.slice(0, i),
        membres.slice(i + 1, membres.length),
      );

      const exchanged = otherMembres.find((otherMembre) =>
        otherMembre.exchangeLastAffectationWith(membre, chunk),
      );

      if (!exchanged) {
        propositions.push(...chunk);
        this.logger.warn(`did not find another membre to exchange files with`);
      }
    }

    return membres.flatMap((membre) => membre.affectations);
  }

  private prepareMembers(
    gradedPropositions: readonly AutoAffectationProposition[],
  ): readonly AffectableMembre[] {
    const builders = this.membres
      .toSorted(AutoAffectationMembre.fromLeastToMostWorkload)
      .map((membre) => membre.prepare(Math.floor(gradedPropositions.length / this.membres.length)));

    let total = builders.reduce((sum, b) => sum + b.take, 0);
    for (let i = 0; total < gradedPropositions.length; i = (i + 1) % builders.length) {
      const builder = builders[i];
      if (builder) {
        builder?.increaseTake();
        total += 1;
      }
    }

    return builders.map((b) => b.build());
  }
}
