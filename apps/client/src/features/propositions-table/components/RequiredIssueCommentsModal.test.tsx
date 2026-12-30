import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { PropositionsTableContext } from '../context/propositions-table.context';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { RequiredIssueCommentsModal } from './RequiredIssueCommentsModal';

const ISSUES = [
  { commentRequired: true, label: 'Avis défavorable', value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' as const },
  { commentRequired: false, label: 'Avis favorable', value: 'AVIS_CONFORME_OU_FAVORABLE' as const },
];

function proposition(id: string, nomMagistrat: string, comment: string | null = null): SessionProposition {
  return {
    id,
    content: {
      issue: comment ? { comment, value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' } : null,
      nomMagistrat,
    },
  } as SessionProposition;
}

function renderModal(propositions: readonly SessionProposition[]) {
  const onConfirm = vi.fn();
  const onDrop = vi.fn();

  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <PropositionsTableContext
        value={{ canManage: true, formation: 'PARQUET', issues: ISSUES, sessionId: 'session-1' }}
      >
        <RequiredIssueCommentsModal
          issue="AVIS_NON_CONFORME_OU_DEFAVORABLE"
          onClosed={vi.fn()}
          onConfirm={onConfirm}
          onDrop={onDrop}
          open
          propositions={propositions}
        />
      </PropositionsTableContext>
    </IntlProvider>,
  );

  return { onConfirm, onDrop };
}

const save = () => screen.getByRole('button', { name: 'Sauvegarder' });

describe('RequiredIssueCommentsModal', () => {
  it('should ask for one comment per magistrate', () => {
    renderModal([
      proposition('proposition-1', 'BOURDIEU Pierre'),
      proposition('proposition-2', 'HARENDT Anna'),
    ]);

    expect(screen.getByText('Commentaires des 2 propositions')).toBeVisible();
    expect(screen.getByRole('textbox', { name: /BOURDIEU Pierre/ })).toBeVisible();
    expect(screen.getByRole('textbox', { name: /HARENDT Anna/ })).toBeVisible();
  });

  it('should name the issue that requires a comment', () => {
    renderModal([proposition('proposition-1', 'BOURDIEU Pierre')]);

    expect(screen.getByText(`L'issue "Avis défavorable" nécessite un commentaire`)).toBeVisible();
  });

  it('should prefill each field with the comment already recorded', () => {
    renderModal([
      proposition('proposition-1', 'BOURDIEU Pierre', 'Déjà motivé'),
      proposition('proposition-2', 'HARENDT Anna'),
    ]);

    expect(screen.getByRole('textbox', { name: /BOURDIEU Pierre/ })).toHaveValue('Déjà motivé');
    expect(screen.getByRole('textbox', { name: /HARENDT Anna/ })).toHaveValue('');
  });

  it('should refuse to save while a single comment is missing', async () => {
    renderModal([
      proposition('proposition-1', 'BOURDIEU Pierre'),
      proposition('proposition-2', 'HARENDT Anna'),
    ]);

    expect(save()).toBeDisabled();

    await userEvent.type(screen.getByRole('textbox', { name: /BOURDIEU Pierre/ }), 'Motif');

    expect(save()).toBeDisabled();
  });

  it('should refuse a comment made of blanks', async () => {
    renderModal([proposition('proposition-1', 'BOURDIEU Pierre')]);

    await userEvent.type(screen.getByRole('textbox', { name: /BOURDIEU Pierre/ }), '   ');

    expect(save()).toBeDisabled();
  });

  it('should report a trimmed comment for each proposition', async () => {
    const { onConfirm } = renderModal([
      proposition('proposition-1', 'BOURDIEU Pierre'),
      proposition('proposition-2', 'HARENDT Anna'),
    ]);

    await userEvent.type(screen.getByRole('textbox', { name: /BOURDIEU Pierre/ }), '  Motif Bourdieu  ');
    await userEvent.type(screen.getByRole('textbox', { name: /HARENDT Anna/ }), 'Motif Harendt');
    await userEvent.click(save());

    expect(onConfirm).toHaveBeenCalledWith([
      { comment: 'Motif Bourdieu', propositionId: 'proposition-1' },
      { comment: 'Motif Harendt', propositionId: 'proposition-2' },
    ]);
  });

  it('should drop the whole batch on cancellation', async () => {
    const { onConfirm, onDrop } = renderModal([proposition('proposition-1', 'BOURDIEU Pierre')]);

    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(onDrop).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
