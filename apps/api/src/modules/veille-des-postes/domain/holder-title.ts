import { lowerFirst } from '../../../utils/french-words';
import { CIVILITIES, type Civility } from '../../magistrat/domain/magistrat-name';
import {
  COUR_DE_CASSATION_POSITION_TITLES,
  type CourDeCassationPosition,
} from '../../shared/cour-de-cassation-position.enum';
import { TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID } from '../../shared/court';

import type { HolderService } from './cour-de-cassation-position';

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
  courtLabel: string;
  courtTypeId: string;
}): string {
  if (holder.courtTypeId === TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID)
    return tribunalJudiciairePresidentTitle(holder);

  const title = titleOf({ man: 'Premier président', woman: 'Première présidente' }, holder.civility);
  return `${title} de la ${lowerFirst(holder.courtLabel)}`;
}

export function courDeCassationHolderTitle(holder: {
  civility: Civility | null;
  position: CourDeCassationPosition;
  service: HolderService;
}): string {
  const title = titleOf(COUR_DE_CASSATION_POSITION_TITLES[holder.position], holder.civility);
  // the first president presides over the court: the others sit in it
  const court = holder.position === 'FIRST_PRESIDENT' ? 'de la Cour de cassation' : 'à la Cour de cassation';
  return holder.service === 'EXTRAORDINARY'
    ? `${title} en service extraordinaire ${court}`
    : `${title} ${court}`;
}

export function tribunalJudiciairePresidentTitle(holder: {
  civility: Civility | null;
  courtLabel: string;
}): string {
  const title = titleOf({ man: 'Président', woman: 'Présidente' }, holder.civility);
  return `${title} du ${lowerFirst(holder.courtLabel)}`;
}
