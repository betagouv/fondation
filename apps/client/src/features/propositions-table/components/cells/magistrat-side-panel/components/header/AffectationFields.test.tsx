import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { PrioriteEnum } from '@/shared/enums/priorite.enum';

import { PrioriteSelect, RapporteurSelect } from './AffectationFields';

function renderWithIntl(ui: ReactNode) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      {ui}
    </IntlProvider>,
  );
}

describe('PrioriteSelect', () => {
  it('adds a priorité that is not yet selected', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<PrioriteSelect onChange={onChange} value={[]} />);

    await user.click(screen.getByRole('button', { name: 'Définir une priorité' }));
    await user.click(await screen.findByRole('option', { name: 'Étoilé' }));

    expect(onChange).toHaveBeenCalledWith([PrioriteEnum.ETOILE]);
  });

  it('removes a priorité that is already selected', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<PrioriteSelect onChange={onChange} value={[PrioriteEnum.ETOILE]} />);

    await user.click(screen.getByRole('button', { name: 'Définir une priorité 1 sélectionné' }));
    await user.click(await screen.findByRole('option', { name: 'Étoilé' }));

    expect(onChange).toHaveBeenCalledWith([]);
  });
});

describe('RapporteurSelect', () => {
  const RAPPORTEURS = [
    { userId: 'b', firstName: 'Marie', lastName: 'Zola' },
    { userId: 'a', firstName: 'Jean', lastName: 'Albert' },
  ];

  it('lists rapporteurs sorted by last name', async () => {
    const user = userEvent.setup();
    renderWithIntl(<RapporteurSelect available={RAPPORTEURS} onChange={vi.fn()} value={[]} />);

    await user.click(screen.getByRole('button', { name: 'Affecter un rapporteur' }));

    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(2);
    expect(options[0]).toBe(screen.getByRole('option', { name: 'Jean ALBERT' }));
  });

  it('toggles a rapporteur by user id', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<RapporteurSelect available={RAPPORTEURS} onChange={onChange} value={[]} />);

    await user.click(screen.getByRole('button', { name: 'Affecter un rapporteur' }));
    await user.click(await screen.findByRole('option', { name: 'Jean ALBERT' }));

    expect(onChange).toHaveBeenCalledWith(['a']);
  });

  it('greys out a membre déporté on the proposition and tells how to affect them', async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <RapporteurSelect
        available={RAPPORTEURS}
        nonAffectableReason={(membreId) => (membreId === 'a' ? 'DEPORTE' : undefined)}
        onChange={vi.fn()}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Affecter un rapporteur' });
    await user.click(trigger);

    expect(await screen.findByRole('option', { name: 'Jean ALBERT (déport)' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Marie ZOLA' })).toBeEnabled();
    expect(trigger).toHaveAccessibleDescription(
      "Un membre déporté de ce dossier ne peut pas être affecté : retirez d'abord son déport.",
    );
  });

  it('greys out a membre who excluded the proposed magistrat', async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <RapporteurSelect
        available={RAPPORTEURS}
        nonAffectableReason={(membreId) => (membreId === 'a' ? 'EXCLUDED_MAGISTRAT' : undefined)}
        onChange={vi.fn()}
        value={[]}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Affecter un rapporteur' });
    await user.click(trigger);

    expect(await screen.findByRole('option', { name: 'Jean ALBERT (magistrat exclu)' })).toBeDisabled();
    expect(trigger).toHaveAccessibleDescription(
      'Un membre pour qui le magistrat proposé est exclu ne peut pas être affecté.',
    );
  });
});
