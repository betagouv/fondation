import Button from '@codegouvfr/react-dsfr/Button';
import Checkbox from '@codegouvfr/react-dsfr/Checkbox';
import clsx from 'clsx';
import { useCallback, useId, useRef, useState } from 'react';

import { useCloseOnLeave } from '@/shared/hooks/useCloseOnLeave';
import { SearchInput } from '@/shared/ui/search-input';
import { matchesSearch } from '@/utils/string.utils';

interface FilterOption {
  value: string;
  label: string;
}

interface DropdownFilterProps {
  tagName: string;
  options: FilterOption[];
  selectedValues: string[];
  onSelectionChange: (selectedValues: string[]) => void;
  className?: string;
  /** a field at the top of the panel that narrows the options down */
  search?: { emptyLabel: string; label: string };
}

export function DropdownFilter({
  tagName,
  options,
  selectedValues,
  onSelectionChange,
  className,
  search,
}: DropdownFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const setOpen = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) setSearchText('');
  }, []);

  const toggleDropdown = () => {
    setOpen(!isOpen);
  };

  const onSearchChange = (text: string) => {
    // measured before the first option hides, or the panel and its field would shrink and grow as the text is typed;
    // a variable read by its min-w class, as the utilities are compiled !important and win over an inline min-width
    const panel = panelRef.current;
    if (panel && !panel.style.getPropertyValue('--open-width'))
      panel.style.setProperty('--open-width', `${panel.offsetWidth}px`);
    setSearchText(text);
  };

  const onChangeHandler = (value: string, isChecked: boolean) => {
    const newSelection = isChecked ? [...selectedValues, value] : selectedValues.filter((v) => v !== value);
    onSelectionChange(newSelection);
  };

  const onBlur = useCloseOnLeave({
    isOpen,
    rootRef: dropdownRef,
    setOpen,
    triggerRef: buttonRef,
  });

  const checkboxOptions = options
    .filter((option) => matchesSearch(option.label, searchText))
    .map((option) => ({
      label: <span className="text-sm leading-6">{option.label}</span>,
      nativeInputProps: {
        checked: selectedValues.includes(option.value),
        name: `checkboxes-${option.value}`,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChangeHandler(option.value, e.target.checked),
        value: option.value,
      },
    }));

  return (
    <div className={clsx('relative', className)} onBlur={onBlur} ref={dropdownRef}>
      <Button
        size="small"
        priority="secondary"
        className="rounded-full whitespace-nowrap transition-colors duration-200"
        style={
          {
            '--active': 'var(--background-action-low-blue-france-active)',
            '--hover': 'var(--background-action-low-blue-france-hover)',
            '--idle': 'transparent',
            backgroundColor: 'var(--background-action-low-blue-france)',
            boxShadow: 'none',
            color: 'var(--text-action-high-blue-france)',
          } as React.CSSProperties
        }
        nativeButtonProps={{ 'aria-controls': isOpen ? panelId : undefined, 'aria-expanded': isOpen }}
        onClick={toggleDropdown}
        ref={buttonRef}
        type="button"
      >
        <span>
          {tagName}
          {selectedValues.length > 0 && <span className="fr-ml-1v text-xs">({selectedValues.length})</span>}
        </span>
        <span
          className={clsx(
            'fr-icon-arrow-down-s-line transition-transform duration-200',
            isOpen && 'rotate-180',
          )}
          aria-hidden="true"
        ></span>
      </Button>

      {isOpen && (
        <div
          className={clsx(
            'animate-in slide-in-from-top-2 fr-mt-2v absolute top-full left-0 z-50 max-h-[250px] w-max max-w-[90vw] min-w-[max(230px,var(--open-width,0px))] overflow-y-auto rounded-lg border border-(--border-default-grey) bg-(--background-default-grey) shadow-lg duration-200',
            // the sticky field carries the top padding, or the options would scroll by in the strip above it
            search ? 'fr-px-4v fr-pb-4v' : 'fr-p-4v',
          )}
          id={panelId}
          ref={panelRef}
        >
          {search && (
            <div className="fr-pt-4v fr-pb-2v sticky top-0 z-1 bg-(--background-default-grey)">
              <SearchInput
                inputProps={{ autoFocus: true }}
                onChange={onSearchChange}
                onClear={() => setSearchText('')}
                placeholder={search.label}
                value={searchText}
              />
            </div>
          )}
          {checkboxOptions.length > 0 && (
            <Checkbox
              className={clsx('fr-mb-0', !search && 'fr-mt-2v')}
              options={checkboxOptions}
              small
              state="default"
            />
          )}
          {search && (
            // mounted before the list empties so that a screen reader announces the message
            <p className="fr-mb-0 text-center text-sm text-(--text-mention-grey)" role="status">
              {checkboxOptions.length === 0 && searchText.trim() !== '' && (
                <span className="fr-pt-4v block">{search.emptyLabel}</span>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
