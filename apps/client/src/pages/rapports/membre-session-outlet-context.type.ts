import type { DetailedSessionDto } from '@api/types';

/** @warning the layout resolves the session before rendering the outlet, so tabs never have to guard it */
export type MembreSessionOutletContext = {
  filtersSlot: Element | null;
  session: DetailedSessionDto;
  toolbarSlot: Element | null;
};
