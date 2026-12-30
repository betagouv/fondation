import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { PropositionsTableContext } from '@/features/propositions-table/context/propositions-table.context';
import type { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';

import type { CurrentIssue } from './IssueCommentModalContext';
import { IssuePropositionCommentModal } from './IssuePropositionCommentModal';

const ISSUES = [
  { commentRequired: true, label: 'Avis défavorable', value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' as const },
  { commentRequired: false, label: 'Avis favorable', value: 'AVIS_CONFORME_OU_FAVORABLE' as const },
];

function renderModal(props: { current: CurrentIssue; issue: IssuePropositionEnum }) {
  const onComment = vi.fn();

  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <PropositionsTableContext
        value={{ canManage: true, formation: 'PARQUET', issues: ISSUES, sessionId: 'session-1' }}
      >
        <IssuePropositionCommentModal
          current={props.current}
          issue={props.issue}
          onClosed={vi.fn()}
          onComment={onComment}
          onDrop={vi.fn()}
          open
        />
      </PropositionsTableContext>
    </IntlProvider>,
  );

  return { onComment };
}

const save = () => screen.getByRole('button', { name: 'Sauvegarder' });

describe('IssuePropositionCommentModal', () => {
  it('should save the existing comment when the issue changes to one requiring a comment', async () => {
    const { onComment } = renderModal({
      current: { comment: 'Déjà écrit', issue: 'AVIS_CONFORME_OU_FAVORABLE' },
      issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
    });

    await userEvent.click(save());

    expect(onComment).toHaveBeenCalledWith('Déjà écrit');
  });

  it('should not save an unchanged comment on the same issue', () => {
    renderModal({
      current: { comment: 'Déjà écrit', issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' },
      issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
    });

    expect(save()).toBeDisabled();
  });
});
