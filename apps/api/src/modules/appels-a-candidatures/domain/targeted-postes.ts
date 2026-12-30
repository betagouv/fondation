import type { DateOnly } from '../../../utils/date-only';

import {
  type AppelACandidaturesType,
  type LolfiJuridiction,
  type TargetJuridictionType,
  sortedJuridictions,
  targetJuridictionOf,
  targetJuridictionTypeOf,
  targetPickOf,
  targetFonctionOf,
} from './appel-a-candidatures';
import { HEAD_FONCTION_GROUP_LABELS, HEAD_FONCTIONS, headFonctionOf } from './appel-a-candidatures-postes';
import type { CandidatureStatus } from './candidature';
import { courDeCassationChamberOf } from './cour-de-cassation-chamber';
import { activeCandidatureCountsBy } from './listed-candidature';
import {
  preciseTargetPosteLabelOf,
  sortedTargetPostes,
  type TargetPoste,
  targetPosteLabelOf,
} from './target-poste';

export type TargetedJuridiction = LolfiJuridiction & { adaptsGuidelines: boolean };

type TargetingAppel = {
  targetJuridictions: readonly TargetedJuridiction[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPostes: readonly TargetPoste[];
  type: AppelACandidaturesType;
};

function headOf(juridiction: LolfiJuridiction) {
  return {
    fonction: headFonctionOf(juridiction.typeJur),
    id: juridiction.codejur,
    label: targetJuridictionOf(juridiction).label,
  };
}

/**
 * the postes a candidate may apply to: the head of each juridiction still open of the types a general appel picks, of each
 * juridiction picked for a specific appel, or a poste of the Cour de cassation picked for an appel of the Cour de cassation:
 * several postes of a fonction are told apart by their chamber or their precision
 */
export function targetedPostesOf(appel: TargetingAppel, openJuridictions: readonly LolfiJuridiction[]) {
  const pick = targetPickOf(appel.type);
  const juridictions: readonly TargetedJuridiction[] =
    pick === 'JURIDICTION_TYPES'
      ? openJuridictions
          .filter((juridiction) =>
            appel.targetJuridictionTypes.includes(targetJuridictionTypeOf(juridiction.typeJur)),
          )
          .map((juridiction) => ({ ...juridiction, adaptsGuidelines: false }))
      : pick === 'JURIDICTIONS'
        ? appel.targetJuridictions
        : [];

  return {
    juridictions: sortedJuridictions(juridictions).map((juridiction) => ({
      adaptsGuidelines: juridiction.adaptsGuidelines,
      ...headOf(juridiction),
    })),
    postes:
      pick === 'POSTES'
        ? sortedTargetPostes(appel.targetPostes).map((line) => ({
            adaptsGuidelines: line.adaptsGuidelines,
            chamber: line.chamber && courDeCassationChamberOf(line.chamber),
            fonction: targetFonctionOf(line.fonction),
            id: line.id,
            label: targetPosteLabelOf(line),
            precision: line.precision,
          }))
        : [],
  };
}

/**
 * each poste an appel received candidatures for, whether it still targets it or not, with its active candidatures: none
 * when all were withdrawn
 */
export type AppliedPostes = {
  juridictions: readonly (LolfiJuridiction & { activeCandidatureCount: number })[];
  /** a poste removed from the appel keeps what the candidature recorded of it */
  postes: readonly (Pick<TargetPoste, 'chamber' | 'fonction' | 'id' | 'precision' | 'profiled'> & {
    activeCandidatureCount: number;
  })[];
};

/** a candidature with what it recorded of its poste */
type PosteCandidature = {
  fonction: TargetPoste['fonction'] | null;
  juridictionId: null | string;
  magistrat: { nominationDate: Date | null };
  posteChamber: TargetPoste['chamber'];
  postePrecision: string | null;
  posteProfiled: boolean | null;
  status: CandidatureStatus;
  submittedAt: Date;
  targetPosteId: string | null;
};

/**
 * @param juridictions the juridictions the candidatures target, as LOLFI names them
 * @param on the day the state is read, today in Paris
 */
export function appliedPostesOf(
  candidatures: readonly PosteCandidature[],
  juridictions: readonly LolfiJuridiction[],
  on: DateOnly,
): AppliedPostes {
  // a poste whose candidatures were all withdrawn or closed still lists, with no active candidature
  const activeCandidatureCounts = activeCandidatureCountsBy(
    candidatures,
    ({ juridictionId, targetPosteId }) => juridictionId ?? targetPosteId,
    on,
  );
  const activeCandidatureCount = (poste: string) => activeCandidatureCounts.get(poste) ?? 0;
  // what a candidature recorded of its poste: the appel may have removed it since
  const postes = new Map(
    candidatures.flatMap(({ fonction, posteChamber, postePrecision, posteProfiled, targetPosteId }) =>
      fonction && targetPosteId
        ? [
            [
              targetPosteId,
              {
                chamber: posteChamber,
                fonction,
                precision: postePrecision,
                profiled: posteProfiled === true,
              },
            ] as const,
          ]
        : [],
    ),
  );

  return {
    juridictions: juridictions.map((juridiction) => ({
      ...juridiction,
      activeCandidatureCount: activeCandidatureCount(juridiction.codejur),
    })),
    postes: [...postes].map(([id, poste]) => ({
      ...poste,
      activeCandidatureCount: activeCandidatureCount(id),
      id,
    })),
  };
}

/** the short label leaves out the fonction: the group of the poste names it */
type Poste = { id: string; label: string; shortLabel: string };

/** as an agent reads it: "Président - Tribunal judiciaire de Grasse" */
function headPosteOf(head: { fonction: { label: string }; id: string; label: string }): Poste {
  return { id: head.id, label: `${head.fonction.label} - ${head.label}`, shortLabel: head.label };
}

function linePosteOf(
  line: Pick<TargetPoste, 'chamber' | 'fonction' | 'id' | 'precision' | 'profiled'>,
): Poste {
  const label = preciseTargetPosteLabelOf(line);
  return { id: line.id, label, shortLabel: label };
}

export const APPEL_POSTE_GROUPS = ['ALL', ...HEAD_FONCTIONS] as const;
export type AppelPosteGroup = (typeof APPEL_POSTE_GROUPS)[number];

const APPEL_POSTE_GROUP_LABELS = {
  ALL: 'Poste',
  ...HEAD_FONCTION_GROUP_LABELS,
} as const satisfies Record<AppelPosteGroup, string>;

type AppelPoste = Poste & { activeCandidatureCount: number; hasCandidatures: boolean };

/** the postes with an active candidature first, each part in its own order */
function appliedFirst(postes: readonly AppelPoste[]): AppelPoste[] {
  return [
    ...postes.filter(({ activeCandidatureCount }) => activeCandidatureCount > 0),
    ...postes.filter(({ activeCandidatureCount }) => activeCandidatureCount === 0),
  ];
}

/**
 * A poste the appel no longer targets stays listed when it received candidatures.
 * An appel never mixes juridictions and fonctions: its type is locked by its first candidature (FON-941)
 */
export function appelPosteGroupsOf(
  appel: TargetingAppel,
  openJuridictions: readonly LolfiJuridiction[],
  applied: AppliedPostes,
) {
  const { heads, postes } = appelPostesOf(appel, openJuridictions, applied);
  const groupOf = (id: AppelPosteGroup, postes: readonly AppelPoste[]) => ({
    id,
    label: APPEL_POSTE_GROUP_LABELS[id],
    postes: appliedFirst(postes),
  });

  return [
    ...HEAD_FONCTIONS.map((head) =>
      groupOf(
        head,
        heads.filter((juridiction) => juridiction.fonction.id === head).map(({ poste }) => poste),
      ),
    ),
    groupOf('ALL', postes),
  ].filter(({ postes }) => postes.length > 0);
}

function appelPostesOf(
  appel: TargetingAppel,
  openJuridictions: readonly LolfiJuridiction[],
  applied: AppliedPostes,
) {
  const targeted = targetedPostesOf(appel, openJuridictions);
  const targetedIds = new Set([...targeted.juridictions, ...targeted.postes].map(({ id }) => id));
  const counts = new Map<string, number>([
    ...applied.juridictions.map(
      ({ activeCandidatureCount, codejur }) => [codejur, activeCandidatureCount] as const,
    ),
    ...applied.postes.map(({ activeCandidatureCount, id }) => [id, activeCandidatureCount] as const),
  ]);
  const counted = (poste: Poste): AppelPoste => ({
    activeCandidatureCount: counts.get(poste.id) ?? 0,
    hasCandidatures: counts.has(poste.id),
    ...poste,
  });
  const untargetedJuridictions = applied.juridictions.filter(({ codejur }) => !targetedIds.has(codejur));
  const untargetedPostes = applied.postes.filter(({ id }) => !targetedIds.has(id));
  const heads = [...targeted.juridictions, ...sortedJuridictions(untargetedJuridictions).map(headOf)];

  return {
    heads: heads.map((head) => ({ fonction: head.fonction, poste: counted(headPosteOf(head)) })),
    postes: [...sortedTargetPostes(appel.targetPostes), ...sortedTargetPostes(untargetedPostes)].map((line) =>
      counted(linePosteOf(line)),
    ),
  };
}

/** a sheet per group: the few postes of a specific appel fit in one whatever their fonction */
export function appelSheetGroupsOf(
  appel: TargetingAppel,
  openJuridictions: readonly LolfiJuridiction[],
  applied: AppliedPostes,
): { id: AppelPosteGroup; postes: AppelPoste[] }[] {
  if (appel.type !== 'SPECIFIC') return appelPosteGroupsOf(appel, openJuridictions, applied);
  const { heads } = appelPostesOf(appel, openJuridictions, applied);
  return heads.length > 0 ? [{ id: 'ALL', postes: appliedFirst(heads.map(({ poste }) => poste)) }] : [];
}
