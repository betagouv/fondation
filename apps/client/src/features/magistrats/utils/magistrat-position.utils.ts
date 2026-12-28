import type { FoundMagistrat } from '@queries/magistrats.queries';

export function currentPositionLabel(currentPosition: FoundMagistrat['currentPosition']): string | null {
  const juridiction =
    currentPosition && (currentPosition.juridiction.label ?? currentPosition.juridiction.id);
  return [currentPosition?.function?.label, juridiction].filter(Boolean).join(' ') || null;
}
