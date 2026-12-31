import type { DateOnly } from '../../../utils/date-only';
import {
  COUR_DE_CASSATION_FONCTION_PLURALS,
  COUR_DE_CASSATION_FONCTIONS,
  type CourDeCassationFonction,
} from '../../shared/cour-de-cassation-fonction.enum';

import type { CandidatureStatus } from './candidature';
import {
  COUR_DE_CASSATION_CHAMBRES,
  type CourDeCassationChambre,
  courDeCassationChambreOf,
} from './cour-de-cassation-chambre';
import { stateOf } from './listed-candidature';
import { headsChambre, posteTitleOf, targetPosteLabelOf } from './target-poste';

type VivierItem = {
  magistratNominatedOn: DateOnly | null;
  posteProfiled: boolean | null;
  status: CandidatureStatus;
  submittedAt: Date;
};

/**
 * The CSM keeps a profiled poste apart from the other postes of its fonction: its candidatures stay out of the vivier
 * of the fonction
 *
 * @param on the day the vivier is read, today in Paris
 */
export function vivierAmong<Candidature extends VivierItem>(
  candidatures: readonly Candidature[],
  on: DateOnly,
): Candidature[] {
  return candidatures.filter((candidature) => !candidature.posteProfiled && isInTheRunning(candidature, on));
}

/** a candidature follows the poste of its line from one appel to the next */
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
  chambre: CourDeCassationChambre | null;
  fonction: CourDeCassationFonction;
};

export function hasVivier(poste: CourDeCassationVivierPoste): boolean {
  return headsChambre(poste.fonction) === (poste.chambre !== null);
}

export function fonctionVivierLabelOf(poste: CourDeCassationVivierPoste): string {
  return poste.chambre
    ? `${posteTitleOf(poste)} de la Cour de cassation`
    : `${COUR_DE_CASSATION_FONCTION_PLURALS[poste.fonction]} de la Cour de cassation`;
}

export function posteProfileVivierLabelOf(poste: PosteProfile): string {
  return `${profiledFonctionVivierLabelOf(poste.fonction)} - ${poste.precision}`;
}

/** the precision of the poste is too long for the name of a file */
export function profiledFonctionVivierLabelOf(fonction: CourDeCassationFonction): string {
  return `${targetPosteLabelOf({ chambre: null, fonction, profiled: true })} de la Cour de cassation`;
}

export type PosteProfile = { fonction: CourDeCassationFonction; id: string; precision: string };

export type CourDeCassationVivier = {
  candidatureCount: number;
  chambre: { id: CourDeCassationChambre; label: string } | null;
  posteProfile: { id: string; precision: string } | null;
};

/** @param postes one per candidature: a poste several candidatures target comes back as many times */
export function courDeCassationViviersOf(
  postes: readonly CourDeCassationVivierPoste[],
  profiledViviers: readonly { candidatureCount: number; poste: PosteProfile }[],
): Map<CourDeCassationFonction, CourDeCassationVivier[]> {
  return new Map(
    COUR_DE_CASSATION_FONCTIONS.map((fonction) => [
      fonction,
      [
        ...(headsChambre(fonction) ? COUR_DE_CASSATION_CHAMBRES : [null]).map((chambre) => ({
          candidatureCount: postes.filter((poste) => poste.fonction === fonction && poste.chambre === chambre)
            .length,
          chambre: chambre && courDeCassationChambreOf(chambre),
          posteProfile: null,
        })),
        ...profiledViviers
          .filter(({ candidatureCount, poste }) => candidatureCount > 0 && poste.fonction === fonction)
          .map(({ candidatureCount, poste }) => ({
            candidatureCount,
            chambre: null,
            posteProfile: { id: poste.id, precision: poste.precision },
          })),
      ],
    ]),
  );
}
