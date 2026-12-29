import { format } from 'date-fns';

import type { DateOnly } from '../../../../utils/date-only';

/** How the action log names a document of a session, with the date of its meeting, or a notice, with its date */
export function documentLabel(document: {
  date: DateOnly;
  type: 'NOTICE_DE_RESTITUTION' | 'ORDRE_DU_JOUR' | 'PROCES_VERBAL';
}): string {
  const date = format(document.date.toLocalStartOfDay(), 'dd/MM/yyyy');
  switch (document.type) {
    case 'ORDRE_DU_JOUR':
      return `Ordre du jour · séance du ${date}`;
    case 'PROCES_VERBAL':
      return `Procès-verbal · séance du ${date}`;
    case 'NOTICE_DE_RESTITUTION':
      return `Notice de restitution du ${date}`;
  }
}
