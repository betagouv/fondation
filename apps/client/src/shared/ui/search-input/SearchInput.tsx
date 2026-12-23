import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import clsx from 'clsx';
import { useRef, useState, type InputHTMLAttributes } from 'react';
import { useIntl } from 'react-intl';

export function SearchInput(props: {
  className?: string;
  /** a visible label points at the field by this id so the placeholder no longer names it */
  id?: string;
  inputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'onChange' | 'value'>;
  /** false in a form since each search landmark fills the list of the screen reader */
  landmark?: boolean;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder?: string;
  value: string;
}) {
  const intl = useIntl();
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasText = props.value.length > 0;
  const clearLabel = intl.formatMessage({ defaultMessage: 'Effacer la recherche' });
  const searchLabel = props.placeholder ?? intl.formatMessage({ defaultMessage: 'Rechercher' });

  return (
    <div className={clsx('relative', props.className)} role={props.landmark === false ? undefined : 'search'}>
      <input
        aria-label={props.id ? undefined : searchLabel}
        type="text"
        {...props.inputProps}
        className={clsx(cx('fr-input'), 'pr-12', props.inputProps?.className)}
        id={props.id}
        onBlur={(event) => {
          setIsFocused(false);
          props.inputProps?.onBlur?.(event);
        }}
        onChange={(e) => props.onChange(e.target.value)}
        onFocus={(event) => {
          setIsFocused(true);
          props.inputProps?.onFocus?.(event);
        }}
        placeholder={searchLabel}
        ref={inputRef}
        value={props.value}
      />
      {hasText ? (
        <button
          aria-label={clearLabel}
          className={clsx(
            cx('fr-icon-close-circle-fill'),
            'absolute top-0 right-0 flex h-full w-10 items-center justify-center rounded-tr bg-(--background-action-high-blue-france) text-(--text-inverted-blue-france) hover:bg-(--background-action-high-blue-france-hover)',
          )}
          onClick={() => {
            props.onClear();
            // the button leaves with the text: without this, the focus would fall back to the page
            inputRef.current?.focus();
          }}
          title={clearLabel}
          type="button"
        />
      ) : (
        !isFocused && (
          <span
            aria-hidden
            className={clsx(
              cx('fr-icon-search-line'),
              'pointer-events-none absolute top-0 right-0 flex h-full w-10 items-center justify-center rounded-tr bg-(--background-action-high-blue-france) text-(--text-inverted-blue-france)',
            )}
          />
        )
      )}
    </div>
  );
}
