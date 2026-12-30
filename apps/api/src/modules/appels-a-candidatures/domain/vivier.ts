import type { DateOnly } from '../../../utils/date-only';
import {
  COUR_DE_CASSATION_FONCTION_HOLDERS,
  COUR_DE_CASSATION_FONCTIONS,
  type CourDeCassationFonction,
} from '../../shared/cour-de-cassation-fonction.enum';

import type { CandidatureStatus } from './candidature';
import {
  COUR_DE_CASSATION_CHAMBERS,
  type CourDeCassationChamber,
  courDeCassationChamberOf,
} from './cour-de-cassation-chamber';
import { stateOf } from './listed-candidature';
import { headsChamber, posteTitleOf, targetPosteLabelOf } from './target-poste';

type VivierItem = {
  /** the nomination_date of its magistrat in the last LOLFI extraction */
  magistratNominatedOn: DateOnly | null;
  posteProfiled: boolean | null;
  status: CandidatureStatus;
  submittedAt: Date;
};

/**
 * the vivier of a poste: its candidatures still in the running whatever their appel. A withdrawn candidature leaves it and
 * so does one closed by the nomination of its magistrat. The CSM keeps a profiled poste apart from the other postes of its
 * fonction: its candidatures stay out of the vivier of the fonction
 *
 * @param on the day the vivier is read, today in Paris
 */
export function vivierAmong<Candidature extends VivierItem>(
  candidatures: readonly Candidature[],
  on: DateOnly,
): Candidature[] {
  return candidatures.filter((candidature) => !candidature.posteProfiled && isInTheRunning(candidature, on));
}

/** the vivier of each profiled poste by its id: a candidature follows the poste of its line from one appel to the next */
export function viviersOfPostesProfiles<Candidature extends VivierItem & { posteProfileId: string | null }>(
  candidatures: readonly Candidature[],
  on: DateOnly,
): Map<string, Candidature[]> {
  return Map.groupBy(
    candidatures.filter(
      (candidature): candidature is Candidature & { posteProfileId: string } =>
        candidature.posteProfileId !== null && isInTheRunning(candidature, on),
    ),
    ({ posteProfileId }) => posteProfileId,
  );
}

function isInTheRunning(candidature: VivierItem, on: DateOnly): boolean {
  return stateOf(candidature, candidature.magistratNominatedOn, on) === 'ACTIVE';
}

export type CourDeCassationVivierPoste = {
  chamber: CourDeCassationChamber | null;
  fonction: CourDeCassationFonction;
};

/** the chamber presidents have one vivier per chamber and the other fonctions one vivier each */
export function hasVivier(poste: CourDeCassationVivierPoste): boolean {
  return headsChamber(poste.fonction) === (poste.chamber !== null);
}

/**
 * "Conseillers de la Cour de cassation" for a fonction named like its tab in the veille des postes or
 * "Président de la chambre sociale de la Cour de cassation" for a chamber
 */
export function fonctionVivierLabelOf(poste: CourDeCassationVivierPoste): string {
  return poste.chamber
    ? `${posteTitleOf(poste)} de la Cour de cassation`
    : `${COUR_DE_CASSATION_FONCTION_HOLDERS[poste.fonction]} de la Cour de cassation`;
}

export function posteProfileVivierLabelOf(poste: PosteProfile): string {
  return `${profiledFonctionVivierLabelOf(poste.fonction)} - ${poste.precision}`;
}

/** the precision of the poste is too long for the name of a file */
export function profiledFonctionVivierLabelOf(fonction: CourDeCassationFonction): string {
  return `${targetPosteLabelOf({ chamber: null, fonction, profiled: true })} de la Cour de cassation`;
}

export type PosteProfile = { fonction: CourDeCassationFonction; id: string; precision: string };

export type CourDeCassationVivier = {
  candidatureCount: number;
  chamber: { id: CourDeCassationChamber; label: string } | null;
  posteProfile: { id: string; precision: string } | null;
};

/**
 * each fonction with its viviers: those of its chambers or its own then those of its profiled postes with candidatures
 *
 * @param postes the poste of each candidature: one that several candidatures target comes back as many times
 */
export function courDeCassationViviersOf(
  postes: readonly CourDeCassationVivierPoste[],
  profiledViviers: readonly { candidatureCount: number; poste: PosteProfile }[],
): Map<CourDeCassationFonction, CourDeCassationVivier[]> {
  return new Map(
    COUR_DE_CASSATION_FONCTIONS.map((fonction) => [
      fonction,
      [
        ...(headsChamber(fonction) ? COUR_DE_CASSATION_CHAMBERS : [null]).map((chamber) => ({
          candidatureCount: postes.filter((poste) => poste.fonction === fonction && poste.chamber === chamber)
            .length,
          chamber: chamber && courDeCassationChamberOf(chamber),
          posteProfile: null,
        })),
        ...profiledViviers
          .filter(({ candidatureCount, poste }) => candidatureCount > 0 && poste.fonction === fonction)
          .map(({ candidatureCount, poste }) => ({
            candidatureCount,
            chamber: null,
            posteProfile: { id: poste.id, precision: poste.precision },
          })),
      ],
    ]),
  );
}
