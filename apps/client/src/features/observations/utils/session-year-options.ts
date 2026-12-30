import type { ListedFollowedUpObservationSessionYearsDto } from '@api/types';

// a year whose last suite was just removed, or a value edited by hand in the link, stays offered while checked: it
// could not be unchecked otherwise
export function toSessionYearOptions(
  data: ListedFollowedUpObservationSessionYearsDto,
  checked: readonly string[],
) {
  const years = new Set([...data.items.map(({ year }) => String(year)), ...checked]);
  return [...years].toSorted((a, b) => b.localeCompare(a)).map((year) => ({ id: year, label: year }));
}
