import clsx from 'clsx';

export const ATTACHED_TABS_STICKY_CLASS_NAME =
  'sticky top-(--fondation-table-header-top) z-3 bg-(--background-default-grey)';

export function attachedTabClassName(props: { isActive: boolean; mergesIntoBanner?: boolean }) {
  return clsx(
    'fr-px-4v fr-py-2v flex w-full items-center justify-center gap-2 bg-none! text-sm leading-5 font-medium whitespace-nowrap no-underline!',
    props.isActive
      ? [
          'relative z-3 -mb-px border-x border-t border-(--border-contrast-grey) text-(--text-active-blue-france)',
          props.mergesIntoBanner ? 'bg-(--background-alt-grey)!' : 'bg-(--background-contrast-grey)!',
        ]
      : 'bg-(--background-action-low-blue-france)! text-(--text-action-high-blue-france) hover:bg-(--background-action-low-blue-france-hover)!',
  );
}

export function AttachedTabCount(props: {
  className?: string;
  count: number | undefined;
  isActive: boolean;
}) {
  if (!Number.isFinite(props.count)) return null;

  return (
    <span
      className={clsx(
        'inline-flex h-5 min-w-5 items-center justify-center rounded px-1.5 text-xs',
        props.className
          ? ['font-bold', props.className]
          : [
              'font-normal text-(--text-mention-grey)',
              // a shade darker on the grey of the current tab where the off-white would hardly show
              props.isActive ? 'bg-(--background-contrast-grey-hover)' : 'bg-(--background-alt-grey)',
            ],
      )}
    >
      {props.count}
    </span>
  );
}
