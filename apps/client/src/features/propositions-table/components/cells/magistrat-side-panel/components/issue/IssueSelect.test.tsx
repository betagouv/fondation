import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';

import { IssueSelect } from './IssueSelect';

const mocks = vi.hoisted(() => ({
  waitForIssueComment: vi.fn(),
  mutate: vi.fn(),
  reset: vi.fn(),
}));

vi.mock('@/features/propositions-table/context/propositions-table.context', async () => {
  const { makeSessionIssues } = await import('@/test-utils/factories/session-issues.factory');

  return {
    usePropositionsTable: () => ({
      formation: 'SIEGE',
      sessionId: 'session-1',
      issues: makeSessionIssues('SIEGE'),
    }),
  };
});

vi.mock('../../../issue-proposition/IssueCommentModalContext', () => ({
  useIssueCommentDialog: () => ({ waitForIssueComment: mocks.waitForIssueComment }),
}));

vi.mock('@queries/nomination-sessions.queries', async (orig) => ({
  ...(await orig<object>()),
  useDefineIssuePropositionMutation: () => ({ mutate: mocks.mutate, reset: mocks.reset }),
}));

function renderSelect(overrides?: Parameters<typeof makeSessionProposition>[0]) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <IssueSelect proposition={makeSessionProposition(overrides)} />
    </IntlProvider>,
  );
}

describe('IssueSelect', () => {
  beforeEach(() => {
    mocks.mutate.mockImplementation((_vars, opts) => {
      opts?.onSuccess?.();
      opts?.onSettled?.();
    });
  });
  afterEach(() => vi.clearAllMocks());

  it('clears the active issue without opening the comment dialog', async () => {
    const user = userEvent.setup();
    renderSelect({ content: { issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: null } } });

    await user.click(screen.getByRole('button', { name: "Ajouter l'issue CONFORME" }));
    await user.click(await screen.findByRole('option', { name: 'CONFORME' }));

    expect(mocks.waitForIssueComment).not.toHaveBeenCalled();
    expect(mocks.mutate).toHaveBeenCalledWith({ comment: null, issue: null });
  });

  it('saves an issue that needs no comment without opening the comment dialog', async () => {
    const user = userEvent.setup();
    renderSelect();

    await user.click(screen.getByRole('button', { name: "Ajouter l'issue Sélectionner" }));
    await user.click(await screen.findByRole('option', { name: 'CONFORME' }));

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(mocks.waitForIssueComment).not.toHaveBeenCalled();
    expect(mocks.mutate).toHaveBeenCalledWith(
      { comment: null, issue: 'AVIS_CONFORME_OU_FAVORABLE' },
      expect.anything(),
    );
    expect(mocks.reset).toHaveBeenCalledTimes(1);
  });

  it('saves the issue when a required comment is confirmed', async () => {
    mocks.waitForIssueComment.mockResolvedValue({ type: 'comment', value: 'Bien' });
    const user = userEvent.setup();
    renderSelect();

    await user.click(screen.getByRole('button', { name: "Ajouter l'issue Sélectionner" }));
    await user.click(await screen.findByRole('option', { name: 'NON CONFORME' }));

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(mocks.waitForIssueComment).toHaveBeenCalledWith('AVIS_NON_CONFORME_OU_DEFAVORABLE', {
      comment: null,
      issue: null,
    });
    expect(mocks.mutate).toHaveBeenCalledWith(
      { comment: 'Bien', issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' },
      expect.anything(),
    );
    expect(mocks.reset).toHaveBeenCalledTimes(1);
  });

  it('keeps the current comment when the new issue needs none', async () => {
    const user = userEvent.setup();
    renderSelect({
      content: { issue: { value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE', comment: 'Déjà écrit' } },
    });

    await user.click(screen.getByRole('button', { name: "Ajouter l'issue NON CONFORME" }));
    await user.click(await screen.findByRole('option', { name: 'CONFORME' }));

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(mocks.mutate).toHaveBeenCalledWith(
      { comment: 'Déjà écrit', issue: 'AVIS_CONFORME_OU_FAVORABLE' },
      expect.anything(),
    );
  });

  it('prefills the dialog with the current comment when the new issue needs one', async () => {
    mocks.waitForIssueComment.mockResolvedValue({ type: 'comment', value: 'Corrigé' });
    const user = userEvent.setup();
    renderSelect({ content: { issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: 'Déjà écrit' } } });

    await user.click(screen.getByRole('button', { name: "Ajouter l'issue CONFORME" }));
    await user.click(await screen.findByRole('option', { name: 'NON CONFORME' }));

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(mocks.waitForIssueComment).toHaveBeenCalledWith('AVIS_NON_CONFORME_OU_DEFAVORABLE', {
      comment: 'Déjà écrit',
      issue: 'AVIS_CONFORME_OU_FAVORABLE',
    });
  });

  it('drops the change without saving when the dialog is cancelled', async () => {
    mocks.waitForIssueComment.mockResolvedValue({ type: 'drop' });
    const user = userEvent.setup();
    renderSelect();

    await user.click(screen.getByRole('button', { name: "Ajouter l'issue Sélectionner" }));
    await user.click(await screen.findByRole('option', { name: 'NON CONFORME' }));

    await waitFor(() => expect(mocks.reset).toHaveBeenCalledTimes(1));
    expect(mocks.mutate).not.toHaveBeenCalled();
  });
});
