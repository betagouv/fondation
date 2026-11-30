import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DropdownFilter } from './DropdownFilter';

const OPTIONS = [
  { label: 'Ouvert', value: 'OPEN' },
  { label: 'Fermé', value: 'CLOSED' },
];

function renderFilter(
  props: { onKeyDown?: () => void; onSelectionChange?: (values: string[]) => void } = {},
) {
  render(
    <div onKeyDown={props.onKeyDown}>
      <DropdownFilter
        onSelectionChange={props.onSelectionChange ?? vi.fn()}
        options={OPTIONS}
        selectedValues={[]}
        tagName="Statut"
      />
      <button type="button">Suivant</button>
    </div>,
  );

  return screen.getByRole('button', { name: 'Statut' });
}

describe('DropdownFilter', () => {
  it.each([
    ['its button', ''],
    ['one of its options', '{Tab}'],
  ])('should close on Escape from %s and give the focus back to its button', async (_focus, keys) => {
    const user = userEvent.setup();
    const button = renderFilter();

    await user.click(button);
    if (keys) await user.keyboard(keys);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('checkbox', { name: 'Ouvert' })).not.toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('should close on Escape when the click left the focus on the page', async () => {
    const user = userEvent.setup();
    const button = renderFilter();

    await user.click(button);
    button.blur();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('checkbox', { name: 'Ouvert' })).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('should close once the focus leaves it', async () => {
    const user = userEvent.setup();
    const button = renderFilter();

    await user.click(button);
    await user.keyboard('{Tab}{Tab}{Tab}');

    expect(screen.getByRole('button', { name: 'Suivant' })).toHaveFocus();
    expect(screen.queryByRole('checkbox', { name: 'Ouvert' })).not.toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('should check an option with the keyboard and keep the focus on it', async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();
    const button = renderFilter({ onSelectionChange });

    await user.click(button);
    await user.keyboard('{Tab}[Space]');

    expect(onSelectionChange).toHaveBeenCalledExactlyOnceWith(['OPEN']);
    expect(screen.getByRole('checkbox', { name: 'Ouvert' })).toHaveFocus();
  });

  it('should tell that its button shows a panel of checkboxes rather than a menu', async () => {
    const user = userEvent.setup();
    const button = renderFilter();

    await user.click(button);

    expect(button).not.toHaveAttribute('aria-haspopup');
    expect(document.getElementById(button.getAttribute('aria-controls') ?? '')).toContainElement(
      screen.getByRole('checkbox', { name: 'Ouvert' }),
    );
  });

  it('should keep the Escape that closes it from closing what holds it even a modal dialog', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();
    const button = renderFilter({ onKeyDown });

    await user.click(button);
    const isNotCanceled = fireEvent.keyDown(button, { key: 'Escape' });

    expect(onKeyDown).not.toHaveBeenCalled();
    expect(isNotCanceled).toBe(false);
  });

  it('should let Escape through while closed', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();
    const button = renderFilter({ onKeyDown });

    button.focus();
    await user.keyboard('{Escape}');

    expect(onKeyDown).toHaveBeenCalledOnce();
  });
});
