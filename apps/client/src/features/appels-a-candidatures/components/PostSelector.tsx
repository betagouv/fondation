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
  AppelACandidaturesPost,
  AppelACandidaturesPostGroup,
} from '@queries/appels-a-candidatures.queries';

import { ActiveApplicationCountBadge } from './ApplicationBadges';

type PostItems = { items: AppelACandidaturesPost[]; value: string };

export function PostSelector(props: {
  groups: AppelACandidaturesPostGroup[];
  onChange: (postId: string) => void;
  selected: AppelACandidaturesPost;
}) {
  const { formatMessage } = useIntl();
  const items = useMemo(
    () => props.groups.map((group): PostItems => ({ items: group.posts, value: group.label })),
    [props.groups],
  );
  const isGrouped = items.length > 1;
  // Base UI leaves the field empty when its text is erased without opening the list
  const [typed, setTyped] = useState<string | null>(null);

  return (
    <ComboboxRoot
      inputValue={typed ?? props.selected.label}
      items={items}
      itemToStringLabel={(post: AppelACandidaturesPost) => post.label}
      onInputValueChange={setTyped}
      onValueChange={(post: AppelACandidaturesPost | null) => post && props.onChange(post.id)}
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
          {(group: PostItems) => (
            <ComboboxGroup items={group.items} key={group.value}>
              {isGrouped && <ComboboxGroupLabel>{group.value}</ComboboxGroupLabel>}
              <ComboboxCollection>
                {(post: AppelACandidaturesPost) => (
                  <ComboboxItem
                    className={clsx(
                      'flex items-center justify-between gap-4 text-sm!',
                      post.activeApplicationCount === 0 && 'text-(--text-mention-grey)',
                    )}
                    key={post.id}
                    value={post}
                  >
                    <span>{isGrouped ? post.shortLabel : post.label}</span>
                    {post.activeApplicationCount > 0 && (
                      <ActiveApplicationCountBadge count={post.activeApplicationCount} />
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
