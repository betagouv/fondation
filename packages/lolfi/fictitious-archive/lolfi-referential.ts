import {
  type LolfiAdministrativePosition,
  type LolfiFormationEnum,
  type LolfiFunction,
  type LolfiGradeEnum,
  type LolfiJuridiction,
  type LolfiJuridictionType,
} from '../src';
import { cityOf } from '../src/generate-lolfi-files';

import administrativePositions from './referential/administrative-positions.json';
import functions from './referential/functions.json';
import juridictionTypes from './referential/juridiction-types.json';
import juridictions from './referential/juridictions.json';
import positionKinds from './referential/position-kinds.json';

/* Exported from staging on 2026-10-07. It holds no personal data: the referential is institutional,
   and the position kinds only count which function exists in which juridiction type at which grade.
   Their holders, the active magistrats on such a position, were counted on production on 2026-11-12 */

export type PositionKind = {
  count: number;
  functionId: string;
  grade: LolfiGradeEnum;
  holders: number;
  juridictionType: string;
};

const TYPES_WITHOUT_JURIDICTION = ['DET', 'SAB', '_NR'];
/* Keep them equal to the OUTRE_MER priority in apps/api/prisma/sql/detailLolfiSessionRawQuery.sql */
const OVERSEAS_POSTAL_CODE = /^9[78]\d{3}/;
const OVERSEAS_CITIES = ['CAYENNE', 'MAMOUDZOU', 'SAINT MARTIN', 'SAINT LAURENT DU MARONI'];

export class LolfiReferential {
  readonly administrativePositions = administrativePositions as readonly LolfiAdministrativePosition[];
  readonly functions = functions as readonly LolfiFunction[];
  readonly juridictions = juridictions as readonly LolfiJuridiction[];
  readonly juridictionTypes = juridictionTypes as readonly LolfiJuridictionType[];

  readonly detachment = this.juridiction('DETACHEMENT');
  readonly noAssignment = this.juridiction('SANS AFFECTATION');

  readonly #functions = new Map(this.functions.map((f) => [f.id, f]));
  readonly #juridictionsBySide = new Map<string, readonly LolfiJuridiction[]>();
  readonly #juridictionsByType = Map.groupBy(this.juridictions, (j) => j.juridictionType);
  readonly #positionKinds = (positionKinds as readonly PositionKind[]).filter(
    (k) => !TYPES_WITHOUT_JURIDICTION.includes(k.juridictionType),
  );

  administrativePosition(id: string): LolfiAdministrativePosition {
    const found = this.administrativePositions.find((p) => p.id === id);
    if (!found) throw new Error(`Unknown administrative position ${id}`);
    return found;
  }

  function(id: string): LolfiFunction {
    const found = this.#functions.get(id);
    if (!found) throw new Error(`Unknown function ${id}`);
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

  positionKindsOf(functionId: string): readonly PositionKind[] {
    return this.#positionKinds.filter(
      (kind) => kind.functionId === functionId && this.juridictionsOf(kind.juridictionType).length > 0,
    );
  }

  positionKindsOfJuridictionType(juridictionType: string): readonly PositionKind[] {
    return this.#positionKinds.filter((kind) => kind.juridictionType === juridictionType);
  }

  positionKindsWeightedByCount(filter: {
    formation: LolfiFormationEnum;
    grade?: LolfiGradeEnum;
  }): ReadonlyMap<PositionKind, number> {
    return new Map(this.#positionKindsOf(filter).map((k) => [k, k.count]));
  }

  positionKindsWeightedByHolders(filter: {
    formation: LolfiFormationEnum;
    grade?: LolfiGradeEnum;
  }): ReadonlyMap<PositionKind, number> {
    return new Map(
      this.#positionKindsOf(filter)
        .filter((k) => k.holders > 0)
        .map((k) => [k, k.holders]),
    );
  }

  positionKindsWhere(predicate: (kind: PositionKind) => boolean): readonly PositionKind[] {
    return this.#positionKinds.filter(predicate);
  }

  #positionKindsOf(filter: { formation: LolfiFormationEnum; grade?: LolfiGradeEnum }): PositionKind[] {
    return this.#positionKinds
      .filter((k) => this.function(k.functionId).formation === filter.formation)
      .filter((k) => !filter.grade || k.grade === filter.grade)
      .filter((k) => this.juridictionsOf(k.juridictionType).length > 0);
  }
}
