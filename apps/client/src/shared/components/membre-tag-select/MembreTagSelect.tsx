import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import Select, { type SelectProps } from '@codegouvfr/react-dsfr/Select';
import { Tag } from '@codegouvfr/react-dsfr/Tag';
import clsx from 'clsx';
import type { ReactNode } from 'react';

type MembreOption = { disabled?: boolean; id: string; label: string };

/** a native select that adds a membre, then each selected membre as a tag removed in one click */
export function MembreTagSelect(props: {
  disabled?: boolean;
  error?: string;
  hint?: ReactNode;
  label: ReactNode;
  nativeSelectProps?: SelectProps['nativeSelectProps'];
  onAdd: (membreId: string) => void;
  onRemove: (membreId: string) => void;
  /** the membres not selected yet, in display order */
  options: readonly MembreOption[];
  placeholder: ReactNode;
  removeTitle: (label: string) => string;
  /** in display order */
  selected: readonly MembreOption[];
}) {
  return (
    <div className="fr-mb-6v">
      <Select
        className="fr-mb-0"
        disabled={props.disabled}
        hint={props.hint}
        label={props.label}
        nativeSelectProps={{
          ...props.nativeSelectProps,
          onChange: (e) => {
            const id = e.currentTarget.value;
            if (props.options.some((option) => option.id === id && !option.disabled)) props.onAdd(id);
          },
          value: '',
        }}
        state={props.error ? 'error' : undefined}
        stateRelatedMessage={props.error}
      >
        <option disabled value="">
          {props.placeholder}
        </option>
        {props.options.map((option) => (
          <option disabled={option.disabled} key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </Select>

      <ul
        className={clsx(
          cx('fr-tags-group--sm', 'fr-tags-group'),
          'flex gap-x-1 transition-opacity duration-150',
          {
            'opacity-0': props.selected.length === 0,
            'fr-mt-2v opacity-100': props.selected.length > 0,
          },
        )}
      >
        {props.selected.map((membre) => (
          <li key={membre.id}>
            <Tag
              as="button"
              dismissible
              nativeButtonProps={{ 'aria-label': props.removeTitle(membre.label), disabled: props.disabled }}
              onClick={() => props.onRemove(membre.id)}
              title={props.removeTitle(membre.label)}
            >
              {membre.label}
            </Tag>
          </li>
        ))}
      </ul>
    </div>
  );
}
