import { lowerFirst } from '../../../utils/french-words';
import { CIVILITIES, type Civility } from '../../magistrat/domain/magistrat-name';
import {
  COUR_DE_CASSATION_FONCTION_TITLES,
  type CourDeCassationFonction,
} from '../../shared/cour-de-cassation-fonction.enum';
import { TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID } from '../../shared/juridiction';

import type { HolderService } from './cour-de-cassation-fonction';

type Titles = { man: string; woman: string };

/** LOLFI sends the civility as free text: anything but MME or M. is unknown */
export function civilityOf(lolfi: string | null): Civility | null {
  return CIVILITIES.find((civility) => civility === lolfi) ?? null;
}

function titleOf(titles: Titles, civility: Civility | null): string {
  return civility === 'MME' ? titles.woman : titles.man;
}

export function courDAppelHeadTitle(holder: {
  civility: Civility | null;
  juridictionLabel: string;
  juridictionTypeId: string;
}): string {
  if (holder.juridictionTypeId === TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID)
    return tribunalJudiciairePresidentTitle(holder);

  const title = titleOf({ man: 'Premier président', woman: 'Première présidente' }, holder.civility);
  return `${title} de la ${lowerFirst(holder.juridictionLabel)}`;
}

export function courDeCassationHolderTitle(holder: {
  civility: Civility | null;
  fonction: CourDeCassationFonction;
  service: HolderService;
}): string {
  const title = titleOf(COUR_DE_CASSATION_FONCTION_TITLES[holder.fonction], holder.civility);
  // the first president presides over the juridiction: the others sit in it
  const juridiction =
    holder.fonction === 'FIRST_PRESIDENT' ? 'de la Cour de cassation' : 'à la Cour de cassation';
  return holder.service === 'EXTRAORDINARY'
    ? `${title} en service extraordinaire ${juridiction}`
    : `${title} ${juridiction}`;
}

export function tribunalJudiciairePresidentTitle(holder: {
  civility: Civility | null;
  juridictionLabel: string;
}): string {
  const title = titleOf({ man: 'Président', woman: 'Présidente' }, holder.civility);
  return `${title} du ${lowerFirst(holder.juridictionLabel)}`;
}
