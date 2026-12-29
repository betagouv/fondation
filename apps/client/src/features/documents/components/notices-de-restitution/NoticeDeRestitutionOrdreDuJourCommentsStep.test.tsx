import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NoticeDeRestitutionContext } from '@/features/documents/context/notice-de-restitution.context';
import type { NoticeDeRestitutionContextType } from '@/features/documents/context/notice-de-restitution.type';

import { NoticeDeRestitutionOrdreDuJourCommentsStep } from './NoticeDeRestitutionOrdreDuJourCommentsStep';

const mocks = vi.hoisted(() => ({ createNoticeDeRestitution: vi.fn() }));

vi.mock('@queries/ordre-du-jour.queries', () => ({
  useListNoticesDeRestitutionOrdresDuJourQuery: () => ({
    data: {
      items: [
        { id: 'ordreDuJour-1', session: { comment: 'Note du SG', id: 'session-1', name: 'Transparence PR' } },
        { id: 'ordreDuJour-2', session: { comment: 'Note du SG', id: 'session-1', name: 'Transparence PR' } },
      ],
    },
  }),
}));

function renderStep(ordresDuJour: Record<string, string | null>, isUnchanged = () => false) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <NoticeDeRestitutionContext
        value={
          {
            createNoticeDeRestitution: mocks.createNoticeDeRestitution,
            goToMetadata: vi.fn(),
            hasAllMandatoryMetadata: true,
            hasFailed: false,
            isDisabled: false,
            isUnchanged,
            noticeDeRestitutionId: null,
            state: { ordresDuJour },
          } as unknown as NoticeDeRestitutionContextType
        }
      >
        <NoticeDeRestitutionOrdreDuJourCommentsStep />
      </NoticeDeRestitutionContext>
    </IntlProvider>,
  );
}

beforeEach(() => mocks.createNoticeDeRestitution.mockClear());

describe('NoticeDeRestitutionOrdreDuJourCommentsStep', () => {
  it('should prefill a new notice with the comment of the session, once per session', async () => {
    renderStep({ 'ordreDuJour-1': null, 'ordreDuJour-2': null });

    expect(screen.getByRole('textbox', { name: 'Commentaire' })).toHaveValue('Note du SG');

    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer la notice' }));
    expect(mocks.createNoticeDeRestitution).toHaveBeenCalledWith({
      ordresDuJour: { 'ordreDuJour-1': 'Note du SG', 'ordreDuJour-2': '' },
    });
  });

  it('should not bring the session comment back once emptied on purpose', async () => {
    renderStep({ 'ordreDuJour-1': null, 'ordreDuJour-2': null });

    await userEvent.clear(screen.getByRole('textbox', { name: 'Commentaire' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer la notice' }));

    expect(mocks.createNoticeDeRestitution).toHaveBeenCalledWith({
      ordresDuJour: { 'ordreDuJour-1': '', 'ordreDuJour-2': '' },
    });
  });

  it('should keep the comment the notice already holds', () => {
    renderStep({ 'ordreDuJour-1': '', 'ordreDuJour-2': '' });

    expect(screen.getByRole('textbox', { name: 'Commentaire' })).toHaveValue('');
  });

  it('should not offer to save a notice as it already is', () => {
    const isUnchanged = vi.fn(() => true);
    renderStep({ 'ordreDuJour-1': 'Note', 'ordreDuJour-2': '' }, isUnchanged);

    expect(screen.getByRole('button', { name: 'Enregistrer la notice' })).toBeDisabled();
    expect(isUnchanged).toHaveBeenCalledWith({
      ordresDuJour: { 'ordreDuJour-1': 'Note', 'ordreDuJour-2': '' },
    });
  });
});
