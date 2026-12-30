import { lowerFirst } from '../../../utils/french-words';
import { CIVILITIES, type Civility } from '../../magistrat/domain/magistrat-name';
import {
  COUR_DE_CASSATION_FONCTION_TITLES,
  type CourDeCassationFonction,
} from '../../shared/cour-de-cassation-fonction.enum';
import { TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID } from '../../shared/juridiction';

import type { ServiceType } from './cour-de-cassation-fonction';

type Titles = { man: string; woman: string };

/** LOLFI sends the civility as free text: anything but MME or M. is unknown */
export function civilityOf(lolfi: string | null): Civility | null {
  return CIVILITIES.find((civility) => civility === lolfi) ?? null;
}

function titleOf(titles: Titles, civility: Civility | null): string {
  return civility === 'MME' ? titles.woman : titles.man;
}

export function courDAppelHeadTitle(magistrat: {
  civility: Civility | null;
  juridictionLabel: string;
  juridictionTypeId: string;
}): string {
  if (magistrat.juridictionTypeId === TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID)
    return tribunalJudiciairePresidentTitle(magistrat);

  const title = titleOf({ man: 'Premier président', woman: 'Première présidente' }, magistrat.civility);
  return `${title} de la ${lowerFirst(magistrat.juridictionLabel)}`;
}

export function magistratCourDeCassationTitle(magistrat: {
  civility: Civility | null;
  fonction: CourDeCassationFonction;
  service: ServiceType;
}): string {
  const title = titleOf(COUR_DE_CASSATION_FONCTION_TITLES[magistrat.fonction], magistrat.civility);
  // the premier président presides over the juridiction: the others sit in it
  const juridiction =
    magistrat.fonction === 'PREMIER_PRESIDENT' ? 'de la Cour de cassation' : 'à la Cour de cassation';
  return magistrat.service === 'EXTRAORDINARY'
    ? `${title} en service extraordinaire ${juridiction}`
    : `${title} ${juridiction}`;
}

export function tribunalJudiciairePresidentTitle(magistrat: {
  civility: Civility | null;
  juridictionLabel: string;
}): string {
  const title = titleOf({ man: 'Président', woman: 'Présidente' }, magistrat.civility);
  return `${title} du ${lowerFirst(magistrat.juridictionLabel)}`;
}
