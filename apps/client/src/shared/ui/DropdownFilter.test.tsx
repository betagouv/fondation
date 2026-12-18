import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';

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

  describe('with a search', () => {
    const ACTIONS = [
      { label: "Ajout d'une observation", value: 'OBSERVATION_ADDED' },
      { label: 'Connexion', value: 'LOGGED_IN' },
      { label: "Suppression d'une session", value: 'SESSION_DELETED' },
    ];

    function renderSearchableFilter(
      selectedValues: string[] = [],
      onSelectionChange = vi.fn(),
      options = ACTIONS,
    ) {
      render(
        <IntlProvider defaultLocale="fr" locale="fr">
          <DropdownFilter
            onSelectionChange={onSelectionChange}
            options={options}
            search={{
              emptyLabel: 'Aucune action ne correspond à la recherche',
              label: 'Rechercher une action',
            }}
            selectedValues={selectedValues}
            tagName="Action"
          />
        </IntlProvider>,
      );

      return screen.getByRole('button', { name: /^Action/ });
    }

    it('should open on its search field', async () => {
      const user = userEvent.setup();
      const button = renderSearchableFilter();

      await user.click(button);

      expect(screen.getByRole('textbox', { name: 'Rechercher une action' })).toHaveFocus();
    });

    it('should offer the options whose label holds the text typed, whatever its case', async () => {
      const user = userEvent.setup();
      const button = renderSearchableFilter();

      await user.click(button);
      await user.keyboard('SESSION');

      expect(screen.getAllByRole('checkbox').map((checkbox) => checkbox.getAttribute('value'))).toEqual([
        'SESSION_DELETED',
      ]);
    });

    it('should announce that no option matches the text typed', async () => {
      const user = userEvent.setup();
      const button = renderSearchableFilter();

      await user.click(button);
      const status = screen.getByRole('status');
      await user.keyboard('audition');

      expect(status).toHaveTextContent('Aucune action ne correspond à la recherche');
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      expect(await axe(document.body)).toHaveNoViolations();
    });

    it('should announce nothing while no text is typed even with no options yet', async () => {
      const user = userEvent.setup();
      const button = renderSearchableFilter([], vi.fn(), []);

      await user.click(button);

      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('should keep checked an option the text typed hides', async () => {
      const user = userEvent.setup();
      const onSelectionChange = vi.fn();
      const button = renderSearchableFilter(['LOGGED_IN'], onSelectionChange);

      await user.click(button);
      await user.keyboard('session');
      await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

      expect(onSelectionChange).not.toHaveBeenCalled();
      expect(button).toHaveTextContent('(1)');
      expect(screen.getByRole('checkbox', { name: 'Connexion' })).toBeChecked();
    });

    it('should close on Escape from its search field', async () => {
      const user = userEvent.setup();
      const button = renderSearchableFilter();

      await user.click(button);
      await user.keyboard('session{Escape}');

      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(button).toHaveFocus();
    });

    it('should offer every option again once reopened', async () => {
      const user = userEvent.setup();
      const button = renderSearchableFilter();

      await user.click(button);
      await user.keyboard('session');
      await user.click(button);
      await user.click(button);

      expect(screen.getByRole('textbox', { name: 'Rechercher une action' })).toHaveValue('');
      expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    });

    it('should keep the width it opened with while the text typed hides options', async () => {
      onTestFinished(() => {
        vi.restoreAllMocks();
      });
      // jsdom lays nothing out: the panel is as wide as 300 px plus 50 px per option it shows
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
        return 300 + 50 * this.querySelectorAll('input[type="checkbox"]').length;
      });
      const user = userEvent.setup();
      const button = renderSearchableFilter();

      await user.click(button);
      await user.keyboard('session');

      expect(document.getElementById(button.getAttribute('aria-controls') ?? '')).toHaveStyle({
        '--open-width': '450px',
      });
    });
  });

  it('should offer no search unless asked to', async () => {
    const user = userEvent.setup();
    const button = renderFilter();

    await user.click(button);

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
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
