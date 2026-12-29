import { Logger } from '@nestjs/common';

import { AutoAffectationMembre } from './auto-affectation-membre';
import { AutoAffectationMembreCollection } from './auto-affectation-membre-collection';
import { AutoAffectationNominationFile } from './auto-affectation-nomination-file';

export class AutoAffectations {
  private readonly logger = new Logger(AutoAffectations.name);

  private constructor(
    private readonly membres: AutoAffectationMembreCollection,
    private readonly nominationFiles: IteratorObject<readonly AutoAffectationNominationFile[]>,
    /** handed back to the affectation, which refuses a non affectable membre whatever the caller */
    readonly membreDeporteIdsByFile: ReadonlyMap<string, ReadonlySet<string>>,
    readonly magistratExcludedMembreIdsByFile: ReadonlyMap<string, ReadonlySet<string>>,
  ) {
    /* istanbul ignore next */
    if (process.env.NODE_ENV === 'test' || process.env.CI) {
      this.logger.localInstance.setLogLevels?.([]);
    }
  }

  static from(props: {
    files: readonly AutoAffectationNominationFile[];
    membres: readonly AutoAffectationMembre[];
  }): AutoAffectations {
    return new AutoAffectations(
      new AutoAffectationMembreCollection(props.membres),
      AutoAffectationNominationFile.group(props.files),
      new Map(props.files.map(({ id, membreDeporteIds }) => [id, membreDeporteIds])),
      new Map(props.files.map(({ id, magistratExcludedMembreIds }) => [id, magistratExcludedMembreIds])),
    );
  }

  distribute(): {
    nominationFileId: string;
    rapporteurIds: readonly string[];
  }[] {
    const result = this.nominationFiles.flatMap((files) => this.membres.affect(files)).toArray();
    this.logger.debug(`${result.length} affectations made`);
    return result;
  }
}
