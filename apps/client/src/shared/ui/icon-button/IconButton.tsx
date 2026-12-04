import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import clsx from 'clsx';
import type { ComponentProps } from 'react';

import type { IconClassName } from '@/shared/ui/icons';
import { Tooltip } from '@/shared/ui/tooltip';

const ICON_BUTTON_CLASS = cx('fr-btn', 'fr-btn--tertiary-no-outline');
const SMALL_CLASS = cx('fr-btn--sm');

export function iconButtonClassName(props: { className?: string; iconId: IconClassName; small?: boolean }) {
  return clsx(ICON_BUTTON_CLASS, props.small && SMALL_CLASS, props.iconId, 'rounded-full', props.className);
}

export function IconButton({
  className,
  disabledReason,
  iconId,
  label,
  small,
  ...props
}: ComponentProps<'button'> & {
  /** the button stays in place greyed with the reason in its tooltip */
  disabledReason?: string | null;
  iconId: IconClassName;
  label: string;
  small?: boolean;
}) {
  return (
    <Tooltip focusable={!!disabledReason} label={disabledReason ?? label}>
      <button
        {...props}
        aria-label={label}
        // a disabled button swallows the pointer and would never open the tooltip
        className={iconButtonClassName({
          className: clsx(className, disabledReason && 'pointer-events-none'),
          iconId,
          small,
        })}
        disabled={props.disabled || !!disabledReason}
        type="button"
      />
    </Tooltip>
  );
}
