import Button from '@codegouvfr/react-dsfr/Button';
import { createContext, useContext, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { FOCUSABLE_SELECTOR } from '@/shared/ui/focusable';
import { onceModalsClosed } from '@/shared/ui/modal';
import { formatFileSize, splitFileName } from '@/utils/file.utils';
import { whoWrote } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';

const CurrentUserIdContext = createContext<string | undefined>(undefined);

const DISABLED_LOOK = 'aria-disabled:cursor-not-allowed aria-disabled:text-(--text-disabled-grey)';

/**
 * the focus would fall to the top of the page with the file removed: it goes to the next file, else to the previous
 * one, else to the first control of the closest block still shown. A confirmation still open gives the focus back to
 * the removed button once closed, so the focus is moved after it
 */
function useFocusKeptOnRemoval(item: RefObject<HTMLLIElement | null>) {
  useLayoutEffect(() => {
    const removed = item.current;
    return () => {
      // the cleanup runs before the item leaves the page: the focus and the blocks around it are still there
      if (!removed) return;
      const heldFocus = removed.contains(document.activeElement);
      if (!heldFocus && !document.querySelector('dialog[open]')) return;
      const blocks: Element[] = [];
      for (let block = removed.parentElement; block && block !== document.body; block = block.parentElement)
        blocks.push(block);
      const { nextElementSibling: next, previousElementSibling: previous } = removed;
      onceModalsClosed(() =>
        queueMicrotask(() => {
          if (removed.isConnected) return;
          // a confirmation opened from elsewhere gave the focus back to a button still shown
          const lost =
            document.activeElement === document.body ||
            !!document.activeElement?.closest('dialog:not([open])');
          if (!heldFocus && !lost) return;
          const firstControlOf = (element: Element | null | undefined) =>
            element?.isConnected ? element.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) : null;
          (
            firstControlOf(next) ??
            firstControlOf(previous) ??
            firstControlOf(blocks.find((block) => block.isConnected))
          )?.focus();
        }),
      );
    };
  }, [item]);
}

export function FileList(props: { 'aria-labelledby'?: string; children: ReactNode }) {
  const { user } = useUser();

  return (
    <CurrentUserIdContext value={user?.id}>
      <ul
        aria-labelledby={props['aria-labelledby']}
        className="fr-m-0 fr-p-0 list-none divide-y divide-(--border-default-grey)"
      >
        {props.children}
      </ul>
    </CurrentUserIdContext>
  );
}

export function FileListItem(props: {
  /** null when the reader is not told who added the file and when */
  addedAt: string | null;
  addedBy: { id: string; name: string } | null;
  children?: ReactNode;
  disabled?: boolean;
  header?: ReactNode;
  name: string;
  onDelete?: () => void;
  onDownload: () => void;
  onOpen: () => void;
  onRename?: () => void;
  size?: number | null;
}) {
  const { formatMessage } = useIntl();
  const currentUserId = useContext(CurrentUserIdContext);
  const item = useRef<HTMLLIElement>(null);
  useFocusKeptOnRemoval(item);
  const unlessDisabled = (action: () => void) => () => {
    if (!props.disabled) action();
  };
  // aria-disabled rather than disabled because a disabled button drops the focus to the top of the page
  const disabled = props.disabled ? ({ 'aria-disabled': true } as const) : undefined;
  const dateAndTime = useDateAndTime();

  const { extension, label } = splitFileName(props.name);
  const format = extension?.toUpperCase();

  return (
    <li className="fr-py-3v" ref={item}>
      {props.header && <div className="fr-mb-2v flex items-center gap-2">{props.header}</div>}

      <div className="flex items-start justify-between gap-4">
        <div className="grid min-w-0 items-center gap-x-2" style={{ gridTemplateColumns: 'auto 1fr' }}>
          <span
            aria-hidden="true"
            className="fr-icon-file-line fr-icon--sm shrink-0 text-(--text-title-blue-france)"
            style={{ transform: 'translateY(1px)' }}
          />
          <button
            {...disabled}
            className="-mx-1 -my-0.5 truncate border-0 bg-transparent px-1 py-0.5 text-left text-(--text-action-high-blue-france) underline underline-offset-2 hover:bg-(--background-default-grey-hover) aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            onClick={unlessDisabled(props.onOpen)}
            title={formatMessage(
              { defaultMessage: 'Ouvrir {name} dans un nouvel onglet' },
              { name: props.name },
            )}
            type="button"
          >
            {label}
          </button>
          <span className="fr-mt-1v col-start-2 text-xs text-(--text-mention-grey)">
            {[
              format,
              props.size != null && formatFileSize(props.size),
              props.addedAt !== null && (
                <FormattedMessage
                  defaultMessage="Ajoutée le {date} à {time}{who, select, self { par vous} someone { par {author}} other {}}"
                  values={{
                    author: props.addedBy?.name,
                    ...dateAndTime(props.addedAt),
                    who: whoWrote({ currentUserId, writer: props.addedBy }),
                  }}
                />
              ),
            ]
              .filter(Boolean)
              .map((detail, index) => (
                <span key={index}>
                  {index > 0 && <span aria-hidden="true"> - </span>}
                  <span>{detail}</span>
                </span>
              ))}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            className={DISABLED_LOOK}
            iconId="fr-icon-download-line"
            nativeButtonProps={disabled}
            onClick={unlessDisabled(props.onDownload)}
            priority="tertiary no outline"
            size="small"
            title={formatMessage({ defaultMessage: 'Télécharger {name}' }, { name: props.name })}
          />
          {props.onRename && (
            <Button
              className={DISABLED_LOOK}
              iconId="fr-icon-edit-line"
              nativeButtonProps={disabled}
              onClick={unlessDisabled(props.onRename)}
              priority="tertiary no outline"
              size="small"
              title={formatMessage({ defaultMessage: 'Renommer {name}' }, { name: props.name })}
            />
          )}
          {props.onDelete && (
            <Button
              className={DISABLED_LOOK}
              iconId="fr-icon-delete-bin-line"
              nativeButtonProps={disabled}
              onClick={unlessDisabled(props.onDelete)}
              priority="tertiary no outline"
              size="small"
              title={formatMessage({ defaultMessage: 'Supprimer {name}' }, { name: props.name })}
            />
          )}
        </div>
      </div>

      {props.children}
    </li>
  );
}
