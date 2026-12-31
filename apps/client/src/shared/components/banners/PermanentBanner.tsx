import clsx from 'clsx';
import type { CSSProperties, PropsWithChildren } from 'react';

export function PermanentBanner(props: PropsWithChildren<{ className?: string; style?: CSSProperties }>) {
  return (
    <p
      className={clsx('fr-mb-0 flex h-10 w-full items-center justify-center text-sm', props.className)}
      style={props.style}
    >
      {props.children}
    </p>
  );
}
