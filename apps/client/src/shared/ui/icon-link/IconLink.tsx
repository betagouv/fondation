import { Link, type LinkProps } from 'react-router';

import { IconButton, iconButtonClassName } from '@/shared/ui/icon-button';
import type { IconClassName } from '@/shared/ui/icons';
import { Tooltip } from '@/shared/ui/tooltip';

export function IconLink(props: {
  className?: string;
  disabled?: boolean;
  iconId: IconClassName;
  label: string;
  newTab?: boolean;
  small?: boolean;
  state?: LinkProps['state'];
  to: LinkProps['to'];
}) {
  const { className, disabled, iconId, label, newTab, small, state, to } = props;

  if (disabled)
    return <IconButton className={className} disabled iconId={iconId} label={label} small={small} />;

  return (
    <Tooltip label={label}>
      <Link
        aria-label={label}
        className={iconButtonClassName({ className, iconId, small })}
        rel={newTab ? 'noopener noreferrer' : undefined}
        state={state}
        target={newTab ? '_blank' : undefined}
        to={to}
      />
    </Tooltip>
  );
}
