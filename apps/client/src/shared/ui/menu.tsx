import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Button, type ButtonProps } from '@codegouvfr/react-dsfr/Button';
import clsx from 'clsx';
import { memo, type PropsWithChildren } from 'react';

export const MenuRoot = BaseMenu.Root;

/** groups items under a label that is no item: the label names the group, read out as the focus enters it */
export const MenuGroup = BaseMenu.Group;
export const MenuGroupLabel = BaseMenu.GroupLabel;

export const MenuTrigger = memo((props: ButtonProps) => (
  <BaseMenu.Trigger
    nativeButton
    // oxlint-disable-next-line @typescript-eslint/no-explicit-any
    render={(renderProps: any) => <Button {...renderProps} {...props} />}
  />
));

export const MenuContent = memo((props: PropsWithChildren) => (
  <BaseMenu.Portal>
    <BaseMenu.Positioner align="end" className="z-(--z-index-popover) outline-hidden" sideOffset={8}>
      <BaseMenu.Popup
        className={clsx(
          'flex origin-(--transform-origin) flex-col rounded-md border border-solid border-(--border-default-grey) bg-[canvas] shadow-lg',
          'transition-[transform,scale,opacity]',
          'data-ending-style:scale-90 data-ending-style:opacity-0 data-starting-style:scale-90',
          'data-starting-style:opacity-0',
          'min-w-(--anchor-width)',
        )}
      >
        {props.children}
      </BaseMenu.Popup>
    </BaseMenu.Positioner>
  </BaseMenu.Portal>
));

export const MenuItem = memo((props: ButtonProps) => (
  <BaseMenu.Item
    nativeButton={!props.linkProps}
    // oxlint-disable-next-line @typescript-eslint/no-explicit-any
    render={(renderProps: any, state) => (
      <Button
        priority="tertiary no outline"
        {...renderProps}
        {...props}
        className={clsx(
          'w-full!',
          'first:data-highlighted:rounded-t-md',
          'last:data-highlighted:rounded-b-md',
          props.className,
        )}
        data-highlighted={state.highlighted}
        // the DSFR Button drops its onClick when it renders a link, which is how the menu closes
        linkProps={props.linkProps && { ...props.linkProps, onClick: renderProps.onClick }}
      >
        {props.children}
      </Button>
    )}
  />
));
