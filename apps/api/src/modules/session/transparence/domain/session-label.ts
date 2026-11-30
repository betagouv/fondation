import { format } from 'date-fns';

import { DateOnly } from '../../../../utils/date-only';

export function sessionLabel(session: { date: DateOnly; name: string }): string {
  return `T ${format(session.date.toLocalStartOfDay(), 'dd/MM/yyyy')} (${session.name})`;
}

export function nominationFileLabel(file: { number: number | null; sessionLabel: string }): string {
  return `${file.sessionLabel} · ${file.number === null ? 'dossier sans numéro' : `dossier n° ${file.number}`}`;
}
