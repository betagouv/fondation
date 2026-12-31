import { format } from 'date-fns';

import { DateOnly } from '../../../../utils/date-only';
import { frenchDate } from '../../../../utils/french-date';
import type { FormationEnum } from '../../../shared/formation.enum';
import { formationLabel } from '../../../shared/mappers/formation.mapper';

/** the session an export is about, in its title: two sessions may share a name */
export function sessionExportContext(session: {
  date: DateOnly;
  formation: FormationEnum;
  name: string;
}): string {
  return `${session.name} · ${formationLabel(session.formation)} · ${frenchDate(session.date)}`;
}

export function sessionLabel(session: { date: DateOnly; name: string }): string {
  return `T ${format(session.date.toLocalStartOfDay(), 'dd/MM/yyyy')} (${session.name})`;
}

export function propositionLabel(proposition: { number: number | null; sessionLabel: string }): string {
  return `${proposition.sessionLabel} · ${proposition.number === null ? 'dossier sans numéro' : `dossier n° ${proposition.number}`}`;
}
