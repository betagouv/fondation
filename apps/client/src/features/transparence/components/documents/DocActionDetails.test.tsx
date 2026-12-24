import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DocActionDetails } from './DocActionDetails';

const openOrdreDuJour = vi.fn();
const openOfficialReport = vi.fn();
const error = vi.fn();

vi.mock('@queries/ordre-du-jour.queries', () => ({
  useDetailsSessionOfficialReportsMutation: () => ({
    mutateAsync: openOfficialReport,
    isPending: false,
  }),
  useDetailsSessionOrdreDuJourMutation: () => ({
    mutateAsync: openOrdreDuJour,
    isPending: false,
  }),
}));

vi.mock('@/shared/ui/toast', () => ({
  useToasts: () => ({ error }),
}));

function renderDocActionDetails(setIsActing = vi.fn()) {
  const replace = vi.fn();
  const close = vi.fn();
  vi.spyOn(window, 'open').mockReturnValue({
    close,
    location: { replace },
  } as unknown as Window);

  const { unmount } = render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <DocActionDetails
        disabled={false}
        doc={{
          createdAt: '2028-03-10T09:00:00.000Z',
          createdBy: null,
          draftChangesBy: null,
          draftUpdate: null,
          id: 'ordreDuJour-1',
          meetingDate: { day: 12, month: 3, year: 2028 },
          name: 'Ordre du jour du 12 mars',
          officialReportId: null,
          officialReportReadiness: { status: 'READY' },
          outdated: false,
          presentation: { status: 'TO_PRESENT' },
          presentationPlans: [],
          status: 'VALIDATED',
          type: 'ordreDuJour',
          validatedAt: '2028-03-10T11:00:00.000Z',
          validatedBy: null,
        }}
        sessionId="session-1"
        setIsActing={setIsActing}
      />
    </IntlProvider>,
  );

  return { close, replace, unmount };
}

describe('DocActionDetails', () => {
  beforeEach(() => {
    openOrdreDuJour.mockReset();
    openOfficialReport.mockReset();
    error.mockClear();
  });

  it('should ask for the ordre du jour document when its name is clicked', async () => {
    openOrdreDuJour.mockResolvedValue({
      id: 'ordreDuJour-1',
      url: 'https://example.fr/doc.pdf',
    });

    const { replace } = renderDocActionDetails();

    await userEvent.click(screen.getByRole('button', { name: 'Ordre du jour du 12 mars' }));

    expect(openOrdreDuJour).toHaveBeenCalledWith({
      ordreDuJourId: 'ordreDuJour-1',
      sessionId: 'session-1',
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('https://example.fr/doc.pdf'));
  });

  it('should open the document even when the request outlives the component', async () => {
    let resolveDetails: (details: { id: string; url: string }) => void;
    openOrdreDuJour.mockReturnValue(new Promise((resolve) => (resolveDetails = resolve)));

    const setIsActing = vi.fn();
    const { replace, unmount } = renderDocActionDetails(setIsActing);

    await userEvent.click(screen.getByRole('button', { name: 'Ordre du jour du 12 mars' }));
    unmount();

    resolveDetails!({ id: 'ordreDuJour-1', url: 'https://example.fr/doc.pdf' });

    await waitFor(() => expect(replace).toHaveBeenCalledWith('https://example.fr/doc.pdf'));
    expect(setIsActing).toHaveBeenLastCalledWith(false);
  });

  it('should tell the user when the document cannot be opened', async () => {
    openOrdreDuJour.mockRejectedValue(new Error('generation failed'));

    const setIsActing = vi.fn();
    const { close } = renderDocActionDetails(setIsActing);

    await userEvent.click(screen.getByRole('button', { name: 'Ordre du jour du 12 mars' }));

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        expect.objectContaining({ title: `Le document n'a pas pu être ouvert` }),
      ),
    );
    expect(close).toHaveBeenCalled();
    expect(setIsActing).toHaveBeenLastCalledWith(false);
  });
});
