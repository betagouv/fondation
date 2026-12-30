import { Checkbox } from '@codegouvfr/react-dsfr/Checkbox';
import { Input } from '@codegouvfr/react-dsfr/Input';
import { useState, type RefObject } from 'react';
import { useDebounce } from 'use-debounce';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import { membreFullName } from '@/utils/user.utils';
import { useMembreListQuery } from '@queries/membres.queries';

type MembreExclusionSelectorProps = {
  formation: FormationEnum;
  excludedMembreIdsRef: RefObject<string[]>;
};

export function MembreExclusionSelector({ formation, excludedMembreIdsRef }: MembreExclusionSelectorProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebounce(search, 600);
  const [selected, setSelected] = useState<Map<string, { firstName: string; lastName: string }>>(new Map());

  const hasSearch = search.trim().length > 0;

  const { data: membresData } = useMembreListQuery({
    formations: ['COMMUN', formation],
    search: debouncedSearch.trim() || undefined,
    pagination: { pageIndex: 0, pageSize: 100 },
  });

  const membres = membresData?.items ?? [];

  const displayedMembres = hasSearch
    ? membres
    : Array.from(selected.entries()).map(([id, info]) => ({ id, ...info }));

  const toggle = (membre: { id: string; firstName: string; lastName: string }) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(membre.id)) {
        next.delete(membre.id);
      } else {
        next.set(membre.id, { firstName: membre.firstName, lastName: membre.lastName });
      }
      excludedMembreIdsRef.current = Array.from(next.keys());
      return next;
    });
  };

  return (
    <div className="fr-mt-4v">
      <Input
        label="Exclusion de membre(s)"
        nativeInputProps={{
          placeholder: 'Rechercher un membre...',
          value: search,
          onChange: (e) => setSearch(e.target.value),
          type: 'text',
        }}
      />
      {displayedMembres.length > 0 && (
        <div className="fr-p-4v max-h-32 overflow-y-auto">
          <Checkbox
            options={displayedMembres.map((membre) => ({
              label: membreFullName(membre),
              nativeInputProps: {
                checked: selected.has(membre.id),
                onChange: () => toggle(membre),
              },
            }))}
          />
        </div>
      )}
    </div>
  );
}
