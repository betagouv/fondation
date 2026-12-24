import {
  Combobox as BaseCombobox,
  type ComboboxInputProps,
  type ComboboxItemProps,
} from '@base-ui/react/combobox';
import { Input } from '@codegouvfr/react-dsfr/Input';
import clsx from 'clsx';
import type { DetailedHTMLProps, InputHTMLAttributes, PropsWithChildren, ReactNode, RefObject } from 'react';

import { SearchInput } from './search-input';

export const ComboboxRoot = BaseCombobox.Root;
export const ComboboxCollection = BaseCombobox.Collection;
export const ComboboxGroup = BaseCombobox.Group;
/** needs `grid` on the root */
export const ComboboxRow = BaseCombobox.Row;
export type ComboboxChangeEventDetails = BaseCombobox.Root.ChangeEventDetails;
export const useComboboxFilter = BaseCombobox.useFilter;

export function ComboboxInput({
  label,
  className,
  ...props
}: Omit<ComboboxInputProps, 'render'> & { label: ReactNode }) {
  return (
    <BaseCombobox.Input
      {...props}
      render={(inputProps) => (
        <Input
          label={label}
          nativeInputProps={
            inputProps as unknown as DetailedHTMLProps<
              InputHTMLAttributes<HTMLInputElement>,
              HTMLInputElement
            >
          }
        />
      )}
      className={clsx(
        `fr-pl-2v h-8 min-w-12 flex-1 rounded-md border-0 bg-transparent`,
        `text-base font-normal text-(--text-default-grey) outline-hidden`,
        className,
      )}
    />
  );
}

export function ComboboxSearchInput({
  id,
  onClear,
  placeholder,
  ...props
}: Omit<ComboboxInputProps, 'id' | 'render'> & { id: string; onClear: () => void; placeholder?: string }) {
  return (
    <BaseCombobox.Input
      {...props}
      render={({ ref, ...rendered }) => {
        const { id: _, value, ...inputProps } = rendered as InputHTMLAttributes<HTMLInputElement>;
        return (
          <SearchInput
            id={id}
            inputProps={inputProps}
            landmark={false}
            // the root follows the typing through the onChange of the field
            onChange={() => {}}
            onClear={onClear}
            placeholder={placeholder}
            ref={ref}
            value={String(value ?? '')}
          />
        );
      }}
    />
  );
}

export function ComboboxEmpty(props: PropsWithChildren) {
  const children = props.children;
  return (
    <BaseCombobox.Empty>
      {typeof children === 'string' ? (
        <div className="fr-p-4v text-center text-xs text-(--text-mention-grey)">{children}</div>
      ) : (
        children
      )}
    </BaseCombobox.Empty>
  );
}

/** a list opened in a modal needs a container inside it or it renders under the modal and stays inert */
export function ComboboxContent(props: PropsWithChildren<{ container?: RefObject<HTMLElement | null> }>) {
  return (
    <BaseCombobox.Portal container={props.container}>
      <BaseCombobox.Positioner className="z-50 outline-hidden" positionMethod="fixed" sideOffset={8}>
        <BaseCombobox.Popup
          className={clsx(
            'flex origin-(--transform-origin) flex-col rounded-md border border-solid border-(--border-default-grey) bg-[canvas] shadow-lg first:rounded-t-none',
            'transition-[transform,scale,opacity]',
            'data-ending-style:scale-90 data-ending-style:opacity-0 data-starting-style:scale-90',
            'data-starting-style:opacity-0',
            'max-h-[min(var(--available-height),24rem)] w-(--anchor-width) max-w-(--available-width)',
            'data-empty:py-4 data-empty:pr-2 data-empty:pl-4',
          )}
        >
          {props.children}
        </BaseCombobox.Popup>
      </BaseCombobox.Positioner>
    </BaseCombobox.Portal>
  );
}

/** scrolls within the height the popup caps, rather than spilling its items below it */
export function ComboboxList({ className, ...props }: BaseCombobox.List.Props) {
  return (
    <BaseCombobox.List {...props} className={clsx('min-h-0 overflow-y-auto overscroll-contain', className)} />
  );
}

export function ComboboxItem({ className, ...props }: ComboboxItemProps) {
  return (
    <BaseCombobox.Item
      {...props}
      className={clsx(
        `fr-p-3v text-base leading-4 outline-hidden`,
        // `grid cursor-default select-none grid-cols-[0.75rem_1fr] items-center gap-2 fr-py-2v fr-pl-4v fr-pr-8v`,
        `data-highlighted:relative data-highlighted:z-0`,
        `data-highlighted:before:absolute data-highlighted:before:inset-0`,
        `cursor-pointer data-highlighted:before:content-[""]`,
        `data-highlighted:outline-2 data-highlighted:outline-(--border-active-blue-france) data-highlighted:hover:outline-0`,
        `last:rounded-b-md data-highlighted:outline-offset-2 first:data-highlighted:rounded-t-none`,
        `data-highlighted:before:z-[-1] data-highlighted:before:bg-(--background-default-grey-hover) last:data-highlighted:before:rounded-b-md`,
        className,
      )}
    />
  );
}

export function ComboboxGroupLabel(props: PropsWithChildren) {
  return (
    <BaseCombobox.GroupLabel className="fr-px-3v fr-pt-3v fr-pb-1v sticky top-0 z-1 bg-[canvas] text-xs font-bold text-(--text-mention-grey)">
      {props.children}
    </BaseCombobox.GroupLabel>
  );
}
