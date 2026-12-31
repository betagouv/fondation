import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import { AppelACandidaturesDestinatairesModal } from './AppelACandidaturesDestinatairesModal';
import { DESTINATAIRES } from './destinataires.fixture';

const PROCUREUR = DESTINATAIRES[0]!;

const queryClient = new QueryClient();

function modalOf(isEdited: boolean, destinataires = DESTINATAIRES, onSaved = vi.fn()) {
  return (
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={queryClient}>
        <AppelACandidaturesDestinatairesModal
          appelId="appel-1"
          document={{ destinataires, isEdited, printedFields: ['date', 'destinataires'] }}
          onClose={vi.fn()}
          onClosed={vi.fn()}
          onSaved={onSaved}
          open
        />
      </QueryClientProvider>
    </IntlProvider>
  );
}

function renderModal(isEdited: boolean, onSaved = vi.fn()) {
  render(modalOf(isEdited, DESTINATAIRES, onSaved));
  return within(screen.getByRole('group', { hidden: true, name: PROCUREUR.name }));
}

describe('AppelACandidaturesDestinatairesModal', () => {
  afterEach(() => vi.restoreAllMocks());

  it('saves only the civility changed so that another person keeps the ones they changed', async () => {
    const change = vi
      .spyOn($api.appelsACandidatures, 'changeAppelACandidaturesDocumentDestinataires')
      .mockResolvedValue({} as never);
    const onSaved = vi.fn();
    const prosecutor = renderModal(false, onSaved);
    const save = screen.getByRole('button', { hidden: true, name: 'Enregistrer les modifications' });
    const user = userEvent.setup();

    expect(prosecutor.getByRole('radio', { hidden: true, name: 'Monsieur' })).toBeChecked();
    expect(save).toBeDisabled();
    await user.click(prosecutor.getByRole('radio', { hidden: true, name: 'Madame' }));
    expect(screen.getByText(PROCUREUR.civilities[0]!.line)).toBeInTheDocument();
    await user.click(save);

    expect(change).toHaveBeenCalledWith(
      expect.objectContaining({ body: { destinataires: [{ civility: 'FEMALE', fonction: PROCUREUR.id }] } }),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it('keeps a civility another person changed while the modal stays open', async () => {
    const change = vi
      .spyOn($api.appelsACandidatures, 'changeAppelACandidaturesDocumentDestinataires')
      .mockResolvedValue({} as never);
    const { rerender } = render(modalOf(false));
    const prosecutor = within(screen.getByRole('group', { hidden: true, name: PROCUREUR.name }));
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { hidden: true, name: 'Madame' }));
    rerender(
      modalOf(
        false,
        DESTINATAIRES.map((destinataire) =>
          destinataire.id === 'DIRECTEUR_ENM' ? { ...destinataire, civility: 'MALE' } : destinataire,
        ),
      ),
    );
    await user.click(screen.getByRole('button', { hidden: true, name: 'Enregistrer les modifications' }));

    expect(change).toHaveBeenCalledWith(
      expect.objectContaining({ body: { destinataires: [{ civility: 'FEMALE', fonction: PROCUREUR.id }] } }),
    );
  });

  it('keeps the save unavailable while it runs', async () => {
    vi.spyOn($api.appelsACandidatures, 'changeAppelACandidaturesDocumentDestinataires').mockReturnValue(
      new Promise(() => {}) as never,
    );
    const prosecutor = renderModal(false);
    const save = screen.getByRole('button', { hidden: true, name: 'Enregistrer les modifications' });
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { hidden: true, name: 'Madame' }));
    await user.click(save);

    expect(save).toBeDisabled();
  });

  it('tells a failed save until another civility is chosen', async () => {
    vi.spyOn($api.appelsACandidatures, 'changeAppelACandidaturesDocumentDestinataires').mockRejectedValue(
      new Error('down'),
    );
    const prosecutor = renderModal(false);
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { hidden: true, name: 'Madame' }));
    await user.click(screen.getByRole('button', { hidden: true, name: 'Enregistrer les modifications' }));
    expect(await screen.findByText("L'enregistrement a échoué, réessayez")).toBeInTheDocument();
    await user.click(prosecutor.getByRole('radio', { hidden: true, name: 'Monsieur' }));

    expect(screen.queryByText("L'enregistrement a échoué, réessayez")).not.toBeInTheDocument();
  });

  it('warns that a rewritten text gives way to a new generated one once a civility changes', async () => {
    const prosecutor = renderModal(true);
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { hidden: true, name: 'Madame' }));

    expect(
      screen.getByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces civilités'),
    ).toBeInTheDocument();
  });

  it('warns of nothing on a rewritten text while no civility changes', () => {
    renderModal(true);

    expect(
      screen.queryByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces civilités'),
    ).not.toBeInTheDocument();
  });

  it('warns of nothing on a generated text', async () => {
    const prosecutor = renderModal(false);
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { hidden: true, name: 'Madame' }));

    expect(
      screen.queryByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces civilités'),
    ).not.toBeInTheDocument();
  });
});
