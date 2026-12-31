import {
  type LolfiFonction,
  type LolfiFormationEnum,
  type LolfiGradeEnum,
  type LolfiJuridiction,
  type LolfiJuridictionType,
  type LolfiPositionAdministrative,
} from '../src';
import { cityOf } from '../src/generate-lolfi-files';

import fonctions from './referential/fonctions.json';
import juridictionTypes from './referential/juridiction-types.json';
import juridictions from './referential/juridictions.json';
import positionsAdministratives from './referential/positions-administratives.json';
import posteKinds from './referential/poste-kinds.json';

/* Exported from staging on 2026-10-07. It holds no personal data: the referential is institutional,
   and the poste kinds only count which fonction exists in which juridiction type at which grade.
   Their magistrats, the active magistrats on such a poste, were counted on production on 2026-11-12 */

export type PosteKind = {
  count: number;
  fonctionId: string;
  grade: LolfiGradeEnum;
  magistrats: number;
  juridictionType: string;
};

const TYPES_WITHOUT_JURIDICTION = ['DET', 'SAB', '_NR'];
/* Keep them equal to the OUTRE_MER priorité in apps/api/prisma/sql/detailLolfiSessionRawQuery.sql */
const OVERSEAS_POSTAL_CODE = /^9[78]\d{3}/;
const OVERSEAS_CITIES = ['CAYENNE', 'MAMOUDZOU', 'SAINT MARTIN', 'SAINT LAURENT DU MARONI'];

export class LolfiReferential {
  readonly positionsAdministratives = positionsAdministratives as readonly LolfiPositionAdministrative[];
  readonly fonctions = fonctions as readonly LolfiFonction[];
  readonly juridictions = juridictions as readonly LolfiJuridiction[];
  readonly juridictionTypes = juridictionTypes as readonly LolfiJuridictionType[];

  readonly detachment = this.juridiction('DETACHEMENT');
  readonly noAssignment = this.juridiction('SANS AFFECTATION');

  readonly #fonctions = new Map(this.fonctions.map((f) => [f.id, f]));
  readonly #juridictionsBySide = new Map<string, readonly LolfiJuridiction[]>();
  readonly #juridictionsByType = Map.groupBy(this.juridictions, (j) => j.juridictionType);
  readonly #posteKinds = (posteKinds as readonly PosteKind[]).filter(
    (k) => !TYPES_WITHOUT_JURIDICTION.includes(k.juridictionType),
  );

  positionAdministrative(id: string): LolfiPositionAdministrative {
    const found = this.positionsAdministratives.find((p) => p.id === id);
    if (!found) throw new Error(`Unknown position administrative ${id}`);
    return found;
  }

  fonction(id: string): LolfiFonction {
    const found = this.#fonctions.get(id);
    if (!found) throw new Error(`Unknown fonction ${id}`);
    return found;
  }

  juridiction(id: string): LolfiJuridiction {
    const found = this.juridictions.find((j) => j.id === id);
    if (!found) throw new Error(`Unknown juridiction ${id}`);
    return found;
  }

  juridictionsOf(type: string): readonly LolfiJuridiction[] {
    return this.#juridictionsByType.get(type) ?? [];
  }

  isOverseas(juridiction: LolfiJuridiction): boolean {
    return (
      OVERSEAS_POSTAL_CODE.test(juridiction.postalCode ?? '') ||
      OVERSEAS_CITIES.includes(cityOf(juridiction.id) ?? '')
    );
  }

  juridictionsOfSide(type: string, overseas: boolean): readonly LolfiJuridiction[] {
    const key = `${type}+${overseas}`;
    const known = this.#juridictionsBySide.get(key);
    if (known) return known;

    const side = this.juridictionsOf(type).filter((j) => this.isOverseas(j) === overseas);
    this.#juridictionsBySide.set(key, side);
    return side;
  }

  posteKindsOf(fonctionId: string): readonly PosteKind[] {
    return this.#posteKinds.filter(
      (kind) => kind.fonctionId === fonctionId && this.juridictionsOf(kind.juridictionType).length > 0,
    );
  }

  posteKindsOfJuridictionType(juridictionType: string): readonly PosteKind[] {
    return this.#posteKinds.filter((kind) => kind.juridictionType === juridictionType);
  }

  posteKindsWeightedByCount(filter: {
    formation: LolfiFormationEnum;
    grade?: LolfiGradeEnum;
  }): ReadonlyMap<PosteKind, number> {
    return new Map(this.#posteKindsOf(filter).map((k) => [k, k.count]));
  }

  posteKindsWeightedByMagistrats(filter: {
    formation: LolfiFormationEnum;
    grade?: LolfiGradeEnum;
  }): ReadonlyMap<PosteKind, number> {
    return new Map(
      this.#posteKindsOf(filter)
        .filter((k) => k.magistrats > 0)
        .map((k) => [k, k.magistrats]),
    );
  }

  posteKindsWhere(predicate: (kind: PosteKind) => boolean): readonly PosteKind[] {
    return this.#posteKinds.filter(predicate);
  }

  #posteKindsOf(filter: { formation: LolfiFormationEnum; grade?: LolfiGradeEnum }): PosteKind[] {
    return this.#posteKinds
      .filter((k) => this.fonction(k.fonctionId).formation === filter.formation)
      .filter((k) => !filter.grade || k.grade === filter.grade)
      .filter((k) => this.juridictionsOf(k.juridictionType).length > 0);
  }
}
