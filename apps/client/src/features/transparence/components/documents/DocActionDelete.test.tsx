import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/shared/ui/toast';

import { DocActionDelete } from './DocActionDelete';
import type { OfficialReportDocument } from './session-document-groups';
import { SessionDocumentsTableContext, type SessionDocument } from './SessionDocumentsTable';

const deleteOrdreDuJour = vi.fn();
const deleteOfficialReport = vi.fn();
const waitForConfirmation = vi.fn();

vi.mock('@/shared/context/confirm-modal', () => ({
  useConfirmModal: () => ({ waitForConfirmation }),
}));

vi.mock('@queries/ordre-du-jour.queries', () => ({
  useDeleteOfficialReportMutation: () => ({
    mutate: deleteOfficialReport,
    isPending: false,
  }),
  useDeleteOrdreDuJour: () => ({ mutate: deleteOrdreDuJour, isPending: false }),
}));

const ORDRE_DU_JOUR: SessionDocument = {
  createdAt: '2028-03-10T09:00:00.000Z',
  createdBy: null,
  draftChangesBy: null,
  draftUpdate: null,
  id: 'ordreDuJour-1',
  meetingDate: { day: 12, month: 3, year: 2028 },
  name: 'Ordre du jour du 12 mars 2028',
  officialReportId: null,
  officialReportReadiness: { status: 'READY' },
  outdated: false,
  presentation: { status: 'TO_PRESENT' },
  presentationPlans: [],
  status: 'VALIDATED',
  type: 'ordreDuJour',
  validatedAt: '2028-03-10T11:00:00.000Z',
  validatedBy: null,
};

const OFFICIAL_REPORT: OfficialReportDocument = {
  createdAt: '2028-03-13T09:00:00.000Z',
  createdBy: null,
  draftChangesBy: null,
  draftUpdate: null,
  id: 'official-report-1',
  meetingDate: { day: 12, month: 3, year: 2028 },
  name: 'Procès-verbal du 12 mars 2028',
  outdated: false,
  status: 'VALIDATED',
  type: 'officialReport',
  validatedAt: '2028-03-13T11:00:00.000Z',
  validatedBy: null,
};

type PresentationPlan = Extract<SessionDocument, { type: 'ordreDuJour' }>['presentationPlans'][number];

function aPresentationPlan(
  props: Pick<PresentationPlan, 'status'> & Partial<PresentationPlan>,
): PresentationPlan {
  return {
    presidentDeSeance: { firstName: 'Paul', lastName: 'Pasteur' },
    date: { day: 30, month: 9, year: 2026 },
    id: 'plan-1',
    isPresented: false,
    otherOrdresDuJourCount: 0,
    time: { hours: 8, minutes: 46, seconds: 0 },
    ...props,
  };
}

async function clickDelete(doc: SessionDocument, officialReport?: OfficialReportDocument) {
  const user = userEvent.setup();
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <ToastProvider>
        <SessionDocumentsTableContext.Provider
          value={{ officialReports: officialReport && new Map([[doc.id, officialReport]]) }}
        >
          <DocActionDelete disabled={false} doc={doc} sessionId="session-1" />
        </SessionDocumentsTableContext.Provider>
      </ToastProvider>
    </IntlProvider>,
  );

  await user.click(screen.getByRole('button', { name: `Supprimer ${doc.name}` }));
}

describe('DocActionDelete', () => {
  beforeEach(() => {
    deleteOrdreDuJour.mockReset();
    deleteOfficialReport.mockReset();
    waitForConfirmation.mockReset().mockResolvedValue({ isConfirmed: true });
  });

  it('should ask to confirm before deleting', async () => {
    await clickDelete(ORDRE_DU_JOUR);

    expect(waitForConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({
        title: `Confirmer la suppression de "${ORDRE_DU_JOUR.name}"`,
      }),
    );
  });

  it('should keep the document when the deletion is not confirmed', async () => {
    waitForConfirmation.mockResolvedValue({ isConfirmed: false });

    await clickDelete(ORDRE_DU_JOUR);

    expect(deleteOrdreDuJour).not.toHaveBeenCalled();
    expect(deleteOfficialReport).not.toHaveBeenCalled();
  });

  it('should delete an ordre du jour', async () => {
    await clickDelete(ORDRE_DU_JOUR);

    expect(deleteOrdreDuJour).toHaveBeenCalledWith({ ordreDuJourId: ORDRE_DU_JOUR.id }, expect.anything());
    expect(deleteOfficialReport).not.toHaveBeenCalled();
  });

  it('should delete an official report', async () => {
    await clickDelete(OFFICIAL_REPORT);

    expect(deleteOfficialReport).toHaveBeenCalledWith(
      { officialReportId: OFFICIAL_REPORT.id },
      expect.anything(),
    );
    expect(deleteOrdreDuJour).not.toHaveBeenCalled();
  });

  async function confirmationContent() {
    const { content } = waitForConfirmation.mock.calls[0][0];
    render(
      <IntlProvider defaultLocale="fr" locale="fr">
        {content}
      </IntlProvider>,
    );
  }

  it('should say the linked official report is validated', async () => {
    const officialReport = { ...OFFICIAL_REPORT, status: 'VALIDATED' as const };
    await clickDelete(
      { ...ORDRE_DU_JOUR, officialReportId: officialReport.id, officialReportReadiness: null },
      officialReport,
    );
    await confirmationContent();

    expect(screen.getByText('Le PV lié est validé et sera supprimé.')).toBeInTheDocument();
  });

  it('should name the notice that goes away with the ordre du jour', async () => {
    await clickDelete({
      ...ORDRE_DU_JOUR,
      presentationPlans: [aPresentationPlan({ isPresented: true, status: 'VALIDATED' })],
    });
    await confirmationContent();

    expect(
      screen.getByText('La notice NDR 30/09/2026, 08:46 - PP, restituée, sera supprimée elle aussi.'),
    ).toBeInTheDocument();
  });

  it('should say the other ordres du jour of the notice can go in another one', async () => {
    await clickDelete({
      ...ORDRE_DU_JOUR,
      presentationPlans: [aPresentationPlan({ otherOrdresDuJourCount: 2, status: 'DRAFT' })],
    });
    await confirmationContent();

    expect(
      screen.getByText(
        'La notice NDR 30/09/2026, 08:46 - PP, en brouillon, sera supprimée elle aussi, et ses 2 autres ordres du jour pourront être repris dans une autre notice.',
      ),
    ).toBeInTheDocument();
  });
  it('should warn that the linked official report goes with the ordre du jour', async () => {
    await clickDelete({
      ...ORDRE_DU_JOUR,
      officialReportId: 'official-report-1',
      officialReportReadiness: null,
    });

    const { content } = waitForConfirmation.mock.calls[0][0];
    render(
      <IntlProvider defaultLocale="fr" locale="fr">
        {content}
      </IntlProvider>,
    );

    expect(screen.getByText('Cela entraînera la suppression du PV lié.')).toBeInTheDocument();
  });
});
