import clsx from 'clsx';
import { useMemo, useState } from 'react';
import { useIntl } from 'react-intl';

import {
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxRoot,
} from '@/shared/ui/combobox';
import type {
  AppelACandidaturesPoste,
  AppelACandidaturesPosteGroup,
} from '@queries/appels-a-candidatures.queries';

import { ActiveCandidatureCountBadge } from './CandidatureBadges';

type PosteItems = { items: AppelACandidaturesPoste[]; value: string };

export function PosteSelector(props: {
  groups: AppelACandidaturesPosteGroup[];
  onChange: (posteId: string) => void;
  selected: AppelACandidaturesPoste;
}) {
  const { formatMessage } = useIntl();
  const items = useMemo(
    () => props.groups.map((group): PosteItems => ({ items: group.postes, value: group.label })),
    [props.groups],
  );
  const isGrouped = items.length > 1;
  // Base UI leaves the field empty when its text is erased without opening the list
  const [typed, setTyped] = useState<string | null>(null);

  return (
    <ComboboxRoot
      inputValue={typed ?? props.selected.label}
      items={items}
      itemToStringLabel={(poste: AppelACandidaturesPoste) => poste.label}
      onInputValueChange={setTyped}
      onValueChange={(poste: AppelACandidaturesPoste | null) => poste && props.onChange(poste.id)}
      value={props.selected}
    >
      <ComboboxInput
        label={formatMessage({ defaultMessage: 'Poste' })}
        // the scrollbar and the group labels of the list take the focus while it is searched
        onBlur={(event) => {
          if (!event.relatedTarget?.closest('[role="listbox"]')) setTyped(null);
        }}
        placeholder={formatMessage({ defaultMessage: 'Rechercher un poste' })}
      />
      <ComboboxContent>
        <ComboboxEmpty>
          {formatMessage({ defaultMessage: 'Aucun poste ne correspond à la recherche' })}
        </ComboboxEmpty>
        <ComboboxList>
          {(group: PosteItems) => (
            <ComboboxGroup items={group.items} key={group.value}>
              {isGrouped && <ComboboxGroupLabel>{group.value}</ComboboxGroupLabel>}
              <ComboboxCollection>
                {(poste: AppelACandidaturesPoste) => (
                  <ComboboxItem
                    className={clsx(
                      'flex items-center justify-between gap-4 text-sm!',
                      poste.activeCandidatureCount === 0 && 'text-(--text-mention-grey)',
                    )}
                    key={poste.id}
                    value={poste}
                  >
                    <span>{isGrouped ? poste.shortLabel : poste.label}</span>
                    {poste.activeCandidatureCount > 0 && (
                      <ActiveCandidatureCountBadge count={poste.activeCandidatureCount} />
                    )}
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </ComboboxRoot>
  );
}
