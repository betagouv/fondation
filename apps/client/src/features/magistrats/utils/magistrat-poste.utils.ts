import type { FoundMagistrat } from '@queries/magistrats.queries';

export function currentPosteLabel(currentPoste: FoundMagistrat['currentPoste']): string | null {
  const juridiction = currentPoste && (currentPoste.juridiction.label ?? currentPoste.juridiction.id);
  return [currentPoste?.fonction?.label, juridiction].filter(Boolean).join(' ') || null;
}
