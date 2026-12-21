import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { SidePanel } from './SidePanel';

function renderPanel(props: { open?: boolean; onClose?: () => void } = {}) {
  const onClose = props.onClose ?? vi.fn();
  const view = render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <SidePanel ariaLabel="Détails" onClose={onClose} open={props.open ?? true}>
        <button type="button">First</button>
        <input aria-label="middle" />
        <button type="button">Last</button>
      </SidePanel>
    </IntlProvider>,
  );
  return { onClose, view };
}

/** a table that hides the column of its last button beside the panel */
function TableWithPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const opener = (name: string) => (
    <button aria-controls="panel" onClick={() => setIsOpen(true)} type="button">
      {name}
    </button>
  );

  return (
    <IntlProvider defaultLocale="fr" locale="fr">
      <div role="table">
        <div role="row">{!isOpen && opener('Other row')}</div>
        <div role="row">
          <span>{opener('Comment')}</span>
          {!isOpen && <span>{opener('Status')}</span>}
        </div>
      </div>
      <SidePanel ariaLabel="Détails" id="panel" onClose={() => setIsOpen(false)} open={isOpen}>
        Content
      </SidePanel>
    </IntlProvider>
  );
}

describe('SidePanel', () => {
  it('moves focus into the panel when opened', () => {
    renderPanel();
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('exposes no dialog while closed, so that it never stands beside another one', () => {
    renderPanel({ open: false });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('exposes the dialog while open', () => {
    renderPanel({ open: true });
    expect(screen.getByRole('dialog', { name: 'Détails' })).toBeVisible();
  });

  it('wraps focus from the last element back to the first on Tab', async () => {
    const user = userEvent.setup();
    renderPanel();

    screen.getByRole('button', { name: 'Last' }).focus();
    await user.tab();

    expect(screen.getByRole('button', { name: 'Fermer' })).toHaveFocus();
  });

  it('wraps focus from the first element back to the last on Shift+Tab', async () => {
    const user = userEvent.setup();
    renderPanel();

    screen.getByRole('button', { name: 'Fermer' }).focus();
    await user.tab({ shift: true });

    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();

    screen.getByRole('button', { name: 'First' }).focus();
    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a click outside but not on one inside', async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();

    await user.click(screen.getByRole('button', { name: 'First' }));
    expect(onClose).not.toHaveBeenCalled();

    await user.click(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open until the click ends so that the page does not move under the pointer', async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();

    await user.pointer({ keys: '[MouseLeft>]', target: document.body });
    expect(onClose).not.toHaveBeenCalled();

    await user.pointer({ keys: '[/MouseLeft]', target: document.body });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open when a button inside is pressed with the keyboard after a right click outside', async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();

    await user.pointer({ keys: '[MouseRight]', target: document.body });
    fireEvent.click(screen.getByRole('button', { name: 'First' }), { detail: 0 });

    expect(onClose).not.toHaveBeenCalled();
  });

  it('leaves the focus to the field clicked beside it', async () => {
    const user = userEvent.setup();
    render(
      <>
        <input aria-label="Rechercher" />
        <TableWithPanel />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Comment' }));

    await user.click(screen.getByRole('textbox', { name: 'Rechercher' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Rechercher' })).toHaveFocus();
  });

  it('stays open on a click in a companion standing beside it', async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();
    const companion = document.createElement('div');
    companion.setAttribute('data-side-panel-companion', '');
    const button = companion.appendChild(document.createElement('button'));
    document.body.appendChild(companion);

    await user.click(button);

    expect(onClose).not.toHaveBeenCalled();
    companion.remove();
  });

  it('publishes its width while open so a companion can stand beside it', () => {
    const { view } = renderPanel();
    expect(document.documentElement.style.getPropertyValue('--fondation-side-panel-width')).toBe('0px');

    view.unmount();
    expect(document.documentElement.style.getPropertyValue('--fondation-side-panel-width')).toBe('');
  });

  it('restores focus to the previously focused element on close', () => {
    const onClose = vi.fn();
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    expect(trigger).toHaveFocus();

    const ui = (open: boolean) => (
      <IntlProvider defaultLocale="fr" locale="fr">
        <SidePanel ariaLabel="Détails" onClose={onClose} open={open}>
          <button type="button">Inside</button>
        </SidePanel>
      </IntlProvider>
    );

    const view = render(ui(false));
    view.rerender(ui(true));
    expect(screen.getByRole('dialog')).toHaveFocus();

    view.rerender(ui(false));
    expect(trigger).toHaveFocus();

    trigger.remove();
  });

  it.each(['Comment', 'Status'])('restores the focus to the button of the row: %s', async (name) => {
    const user = userEvent.setup();
    render(<TableWithPanel />);

    await user.click(screen.getByRole('button', { name }));
    expect(screen.getByRole('dialog')).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(screen.getByRole('button', { name })).toHaveFocus();
  });

  it('restores the focus on close without scrolling the page back to the element', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    const focus = vi.spyOn(trigger, 'focus');

    const ui = (open: boolean) => (
      <IntlProvider defaultLocale="fr" locale="fr">
        <SidePanel ariaLabel="Détails" onClose={vi.fn()} open={open}>
          <button type="button">Inside</button>
        </SidePanel>
      </IntlProvider>
    );
    const view = render(ui(true));
    view.rerender(ui(false));

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });

    trigger.remove();
  });
});
