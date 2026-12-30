import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';

import { IssueSection } from './IssueSection';

const mocks = vi.hoisted(() => ({ isSg: vi.fn(() => true) }));

vi.mock('@/features/auth/hooks/roles.hook', () => ({ useIsSgNavigation: () => mocks.isSg() }));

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
  useIssueCommentDialog: () => ({ waitForIssueComment: vi.fn() }),
}));

vi.mock('../membres-deportes/MembresDeportes', () => ({ MembresDeportes: () => <p>Membres déportés</p> }));

vi.mock('@queries/nomination-sessions.queries', async (orig) => ({
  ...(await orig<object>()),
  useDefineIssuePropositionMutation: () => ({ mutate: vi.fn(), reset: vi.fn() }),
}));

const ISSUE = { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: 'Avis favorable' } as const;

function renderIssue(canUpdate: boolean) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <IssueSection proposition={makeSessionProposition({ canUpdate, content: { issue: ISSUE } })} />
    </IntlProvider>,
  );
}

describe('IssueSection', () => {
  beforeEach(() => mocks.isSg.mockReturnValue(true));
  afterEach(() => vi.clearAllMocks());

  it('lets the secrétariat général change the issue and its comment', () => {
    renderIssue(true);

    expect(screen.getByRole('button', { name: "Ajouter l'issue CONFORME" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Modifier' })).toBeInTheDocument();
  });

  it('offers no action on a proposition that can no longer be updated', () => {
    renderIssue(false);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Avis favorable')).toBeVisible();
  });

  it('gathers the déport with the issue for the secrétariat général', () => {
    renderIssue(true);

    expect(screen.getByRole('heading', { name: 'Déport et issue' })).toBeVisible();
    expect(screen.getByText('Membres déportés')).toBeVisible();
  });

  it('shows a membre the issue alone, the membres déportés being listed under the rapporteurs', () => {
    mocks.isSg.mockReturnValue(false);
    renderIssue(false);

    expect(screen.getByRole('heading', { name: 'Issue' })).toBeVisible();
    expect(screen.queryByText('Membres déportés')).not.toBeInTheDocument();
  });

  it('shows the comment in the membre space without letting change it, even to an admin the API lets update the proposition', () => {
    mocks.isSg.mockReturnValue(false);
    renderIssue(true);

    expect(screen.getByText('Avis favorable')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
