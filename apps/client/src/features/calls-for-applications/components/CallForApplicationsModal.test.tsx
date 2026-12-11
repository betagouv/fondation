import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';
import type { FoundCallForApplicationsFormDto } from '@api/types';
import type { CallForApplications } from '@queries/calls-for-applications.queries';

import { CallForApplicationsModal } from './CallForApplicationsModal';

const FORM: FoundCallForApplicationsFormDto = {
  commentMaxLength: 50_000,
  dateRange: { max: '2100-12-31', min: '2000-01-01' },
  generalCallHeads: [
    { id: 'COURT_OF_APPEAL', label: "Premiers présidents de cour d'appel" },
    { id: 'JUDICIAL_COURT', label: 'Présidents de tribunal judiciaire' },
  ],
  positionPrecisionMaxLength: 500,
  profilablePositions: [
    { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
    { id: 'AUDITOR_SECOND_GRADE', label: 'Auditeur 2e grade' },
    { id: 'COUNSELLOR', label: 'Conseiller' },
    { id: 'REFERENDARY_COUNSELLOR', label: 'Conseiller référendaire' },
  ],
  targetCourtTypes: [
    {
      courts: [
        { id: 'CA  AGEN', label: "Cour d'appel d'Agen", shortLabel: 'CA Agen', type: 'COURT_OF_APPEAL' },
        { id: 'CA  LYON', label: "Cour d'appel de Lyon", shortLabel: 'CA Lyon', type: 'COURT_OF_APPEAL' },
        {
          id: 'TSA SAINT PIERRE ET MIQUELON',
          label: "Tribunal supérieur d'appel de Saint-Pierre et Miquelon",
          shortLabel: 'TSA Saint-Pierre et Miquelon',
          type: 'COURT_OF_APPEAL',
        },
      ],
      type: { id: 'COURT_OF_APPEAL', label: "Cours d'appel" },
      typeInSentence: "cours d'appel",
    },
    {
      courts: [
        {
          id: 'TJ  AGEN',
          label: "Tribunal judiciaire d'Agen",
          shortLabel: 'TJ Agen',
          type: 'JUDICIAL_COURT',
        },
        {
          id: 'TJ  AUCH',
          label: "Tribunal judiciaire d'Auch",
          shortLabel: 'TJ Auch',
          type: 'JUDICIAL_COURT',
        },
        {
          id: 'TPI NOUMEA',
          label: 'Tribunal de première instance de Nouméa',
          shortLabel: 'TPI Nouméa',
          type: 'JUDICIAL_COURT',
        },
      ],
      type: { id: 'JUDICIAL_COURT', label: 'Tribunaux judiciaires' },
      typeInSentence: 'tribunaux judiciaires',
    },
  ],
  targetPositions: [
    { id: 'FIRST_PRESIDENT', label: 'Premier président' },
    { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
    { id: 'COUNSELLOR', label: 'Conseiller' },
    { id: 'REFERENDARY_COUNSELLOR', label: 'Conseiller référendaire' },
    { id: 'AUDITOR_SECOND_GRADE', label: 'Auditeur 2e grade' },
    { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
  ],
  types: [
    {
      type: { id: 'GENERAL', label: 'Général' },
      scope: "Vise la présidence de toutes les cours d'appel, de tous les tribunaux judiciaires ou des deux",
      targetPick: 'COURT_TYPES',
    },
    {
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      scope: 'Vise la présidence des juridictions choisies',
      targetPick: 'COURTS',
    },
    {
      type: { id: 'CCASS', label: 'Cour de cassation' },
      scope: 'Vise les postes de la Cour de cassation choisis',
      targetPick: 'POSITIONS',
    },
  ],
};

const SAVED = {
  canChange: true,
  canChangeType: true,
  canDelete: true,
  canGenerateDocument: false,
  canListApplications: false,
  canPublish: false,
  changeNeedsConfirmation: false,
  comment: null,
  createdOn: { day: 20, month: 11, year: 2026 },
  deadline: null,
  deletionRefusal: null,
  document: null,
  documentMetadataRequired: false,
  guidelinesAdaptations: [],
  guidelinesAdaptedPositions: [],
  history: [],
  id: 'call-1',
  lastUpdate: null,
  profiledPositions: [],
  published: null,
  publishedOn: null,
  guidelinesAdaptationCheckRequired: false,
  status: { id: 'UNPUBLISHED', label: 'Non publié' },
  targetCourts: [],
  targetCourtTypes: [
    { id: 'COURT_OF_APPEAL', label: "Premiers présidents de cour d'appel" },
    { id: 'JUDICIAL_COURT', label: 'Présidents de tribunal judiciaire' },
  ],
  targetLabel: "Cours d'appel et tribunaux judiciaires",
  targetPositions: [],
  type: { id: 'GENERAL', label: 'Général' },
  typeChangeRefusal: null,
  typeInSentence: 'général',
} satisfies CallForApplications;

function adaptationOf(court: string): string {
  return `Adapter les lignes directrices de gestion sur la durée d'affectation du poste actuel pour ${court}`;
}

/** what the client of the API throws on a 400 or a 409 naming what to fix */
function refusal(validationError: string, status: 400 | 409 = 400): unknown {
  try {
    httpAssert(Response.json({ validationError }, { status }));
  } catch (error) {
    return error;
  }
}

function renderModal(edited: CallForApplications | null = null) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  const onClose = vi.fn();
  const modal = (call: CallForApplications | null) => (
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <CallForApplicationsModal edited={call} onClose={onClose} onClosed={vi.fn()} open />
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>
  );
  const { rerender } = render(modal(edited));

  /** the call loaded again while the modal stays open, as after a refusal */
  const reload = (call: CallForApplications) => rerender(modal(call));
  return { onClose, reload };
}

describe('CallForApplicationsModal', () => {
  beforeEach(() => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue({
      data: FORM,
    } as never);
  });
  afterEach(() => vi.restoreAllMocks());

  it('creates a general call on the heads it keeps checked without the dates left empty', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    const { onClose } = renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'GENERAL');
    expect(
      screen.getByText(
        "Vise la présidence de toutes les cours d'appel, de tous les tribunaux judiciaires ou des deux",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Présidents de tribunal judiciaire' })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: "Premiers présidents de cour d'appel" }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: {
          comment: null,
          deadline: null,
          guidelinesAdaptations: [],
          guidelinesAdaptedPositions: [],
          profiledPositions: [],
          publishedOn: null,
          targetCourts: [],
          targetCourtTypes: ['JUDICIAL_COURT'],
          targetPositions: [],
          type: 'GENERAL',
        },
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('waits for a head checked before creating a general call', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'GENERAL');
    await user.click(screen.getByRole('checkbox', { name: "Premiers présidents de cour d'appel" }));
    await user.click(screen.getByRole('checkbox', { name: 'Présidents de tribunal judiciaire' }));

    expect(screen.getByRole('button', { name: "Créer l'appel à candidatures" })).toBeDisabled();
  });

  it('asks for the application period before the type of the call', async () => {
    renderModal();

    const type = await screen.findByRole('combobox', { name: /Type d'appel/ });
    expect(
      screen.getByLabelText(/Date de publication/).compareDocumentPosition(type) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('stays open and says so when the creation fails', async () => {
    vi.spyOn($api.callsForApplications, 'createCallForApplications').mockRejectedValue(new Error('500'));
    const { onClose } = renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'GENERAL');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La création a échoué, réessayez');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('tells why the API refuses the call', async () => {
    vi.spyOn($api.callsForApplications, 'createCallForApplications').mockRejectedValue(
      refusal('La date limite ne peut pas précéder la date de publication'),
    );
    const { onClose } = renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'GENERAL');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(
      await screen.findByText('La date limite ne peut pas précéder la date de publication'),
    ).toBeInTheDocument();
    expect(screen.queryByText('La création a échoué, réessayez')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('updates the call it opens on with the values it holds', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    const { onClose } = renderModal({
      ...SAVED,
      comment: 'Postes vacants',
      deadline: { day: 15, month: 1, year: 2027 },
      publishedOn: { day: 1, month: 12, year: 2026 },
      targetCourtTypes: [{ id: 'JUDICIAL_COURT', label: 'Présidents de tribunal judiciaire' }],
    });
    const user = userEvent.setup();

    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), ' et créés');
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: {
          comment: 'Postes vacants et créés',
          deadline: '2027-01-15',
          guidelinesAdaptations: [],
          guidelinesAdaptedPositions: [],
          profiledPositions: [],
          publishedOn: '2026-12-01',
          targetCourts: [],
          targetCourtTypes: ['JUDICIAL_COURT'],
          targetPositions: [],
          type: 'GENERAL',
        },
        path: { callId: 'call-1' },
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the type of a published call, tells why and saves another field with it', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      canChangeType: false,
      status: { id: 'PUBLISHED', label: 'Publié' },
      targetCourts: [
        {
          id: 'TJ  AUCH',
          label: "Tribunal judiciaire d'Auch",
          shortLabel: 'TJ Auch',
          type: 'JUDICIAL_COURT',
        },
      ],
      targetLabel: "Tribunal judiciaire d'Auch",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeChangeRefusal: "Le type d'un appel publié ou qui a reçu une candidature ne peut plus être changé.",
      typeInSentence: 'spécifique',
    });
    const user = userEvent.setup();
    const type = await screen.findByRole('combobox', { name: /Type d'appel/ });

    expect(type).toBeDisabled();
    expect(type).toHaveValue('SPECIFIC');
    expect(type).toHaveAccessibleDescription(
      "Le type d'un appel publié ou qui a reçu une candidature ne peut plus être changé.",
    );
    expect(screen.getByText('Vise la présidence des juridictions choisies')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Commentaire' }), 'Postes vacants');
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ comment: 'Postes vacants', type: 'SPECIFIC' }),
      }),
    );
  });

  it('gives back the type the call keeps once published while the modal was open, and saves the other fields with it', async () => {
    const typeKept = "Le type d'un appel publié ou qui a reçu une candidature ne peut plus être changé.";
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockRejectedValueOnce(refusal(typeKept, 409))
      .mockResolvedValueOnce({ data: undefined } as never);
    const specific = {
      ...SAVED,
      targetCourts: [
        {
          id: 'TJ  AUCH',
          label: "Tribunal judiciaire d'Auch",
          shortLabel: 'TJ Auch',
          type: 'JUDICIAL_COURT',
        },
      ],
      targetLabel: "Tribunal judiciaire d'Auch",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    } satisfies CallForApplications;
    const { onClose, reload } = renderModal(specific);
    const user = userEvent.setup();

    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), 'Postes vacants');
    await user.selectOptions(screen.getByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await user.click(screen.getByRole('checkbox', { name: 'Conseiller' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(typeKept);
    reload({
      ...specific,
      canChangeType: false,
      status: { id: 'PUBLISHED', label: 'Publié' },
      typeChangeRefusal: typeKept,
    });

    expect(screen.getByRole('combobox', { name: /Type d'appel/ })).toHaveValue('SPECIFIC');
    expect(screen.queryByRole('checkbox', { name: 'Conseiller' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          comment: 'Postes vacants',
          targetCourts: ['TJ  AUCH'],
          targetPositions: [],
          type: 'SPECIFIC',
        }),
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('warns under the type that another one discards the text of the document edited by hand', async () => {
    const warning = 'Le texte réécrit du document sera remplacé par le texte généré pour ce type';
    renderModal({
      ...SAVED,
      document: {
        editNeedsConfirmation: false,
        signedVersionOutdated: false,
        status: { id: 'DRAFT', label: 'Brouillon' },
        summary: 'Brouillon',
        typeChangeDiscardsText: true,
      },
    });
    const user = userEvent.setup();
    const type = await screen.findByRole('combobox', { name: /Type d'appel/ });

    expect(screen.queryByText(warning)).not.toBeInTheDocument();
    await user.selectOptions(type, 'SPECIFIC');
    expect(screen.getByText(warning)).toBeInTheDocument();
    await user.selectOptions(type, 'GENERAL');
    expect(screen.queryByText(warning)).not.toBeInTheDocument();
  });

  it('saves nothing while the form still holds the values saved', async () => {
    renderModal(SAVED);
    const user = userEvent.setup();
    const comment = await screen.findByRole('textbox', { name: 'Commentaire' });
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications' });

    expect(save).toBeDisabled();
    await user.type(comment, 'Postes vacants');
    expect(save).toBeEnabled();
  });

  it('checks both heads of a specific call turned into a general one', async () => {
    renderModal({
      ...SAVED,
      targetCourts: [
        { id: 'CA  AGEN', label: "Cour d'appel d'Agen", shortLabel: 'CA Agen', type: 'COURT_OF_APPEAL' },
      ],
      targetCourtTypes: [],
      targetLabel: "Cour d'appel d'Agen",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    });
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'GENERAL');

    expect(screen.getByRole('checkbox', { name: "Premiers présidents de cour d'appel" })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Présidents de tribunal judiciaire' })).toBeChecked();
  });

  it('saves nothing once a head unchecked is checked again', async () => {
    renderModal(SAVED);
    const user = userEvent.setup();
    const courtsOfAppeal = await screen.findByRole('checkbox', {
      name: "Premiers présidents de cour d'appel",
    });

    await user.click(courtsOfAppeal);
    await user.click(courtsOfAppeal);

    expect(screen.getByRole('button', { name: 'Enregistrer les modifications' })).toBeDisabled();
  });

  it('opens a call for the Cour de cassation on its positions and saves a position added', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetLabel: 'Premier président et Conseiller',
      targetPositions: [
        { id: 'FIRST_PRESIDENT', label: 'Premier président' },
        { id: 'COUNSELLOR', label: 'Conseiller' },
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();
    const chamberPresident = await screen.findByRole('checkbox', { name: 'Président de chambre' });
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications' });

    expect(screen.getByRole('checkbox', { name: 'Premier président' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Conseiller' })).toBeChecked();
    await user.click(chamberPresident);
    await user.click(chamberPresident);
    expect(save).toBeDisabled();
    await user.click(chamberPresident);
    await user.click(save);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: ['FIRST_PRESIDENT', 'CHAMBER_PRESIDENT', 'COUNSELLOR'],
        }),
      }),
    );
  });

  it('creates a specific call once a court found by a search is picked', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'SPECIFIC');
    const save = screen.getByRole('button', { name: "Créer l'appel à candidatures" });
    await user.click(screen.getByRole('checkbox', { name: 'Tribunaux judiciaires' }));
    expect(save).toBeDisabled();
    await user.type(
      screen.getByRole('textbox', { name: 'Rechercher une juridiction parmi les tribunaux judiciaires' }),
      'auch',
    );
    expect(screen.queryByRole('checkbox', { name: "Tribunal judiciaire d'Agen" })).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: "Tribunal judiciaire d'Auch" }));
    await user.click(save);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ targetCourts: ['TJ  AUCH'], type: 'SPECIFIC' }),
      }),
    );
  });

  it('waits for a court in each type checked before creating a specific call', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'SPECIFIC');
    await user.click(screen.getByRole('checkbox', { name: "Cours d'appel" }));
    await user.click(screen.getByRole('checkbox', { name: 'Tribunaux judiciaires' }));
    await user.click(screen.getByRole('checkbox', { name: "Tribunal judiciaire d'Auch" }));
    const save = screen.getByRole('button', { name: "Créer l'appel à candidatures" });

    expect(save).toBeDisabled();
    expect(
      screen.getByText("Choisissez au moins une juridiction parmi les cours d'appel"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: "Cour d'appel d'Agen" }));
    expect(save).toBeEnabled();
  });

  it('opens a specific call on its courts and gives back those of a type checked again but saves none of a type unchecked', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetCourts: [
        { id: 'CA  AGEN', label: "Cour d'appel d'Agen", shortLabel: 'CA Agen', type: 'COURT_OF_APPEAL' },
        {
          id: 'TJ  AUCH',
          label: "Tribunal judiciaire d'Auch",
          shortLabel: 'TJ Auch',
          type: 'JUDICIAL_COURT',
        },
      ],
      targetLabel: "Cour d'appel d'Agen et Tribunal judiciaire d'Auch",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    });
    const user = userEvent.setup();

    expect(await screen.findByText("Cour d'appel d'Agen")).toBeInTheDocument();
    expect(screen.getByText("Tribunal judiciaire d'Auch")).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: "Cours d'appel" }));
    expect(screen.queryByText("Cour d'appel d'Agen")).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: "Cours d'appel" }));
    expect(screen.getByText("Cour d'appel d'Agen")).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: "Cour d'appel d'Agen" })).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: "Cours d'appel" }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ targetCourts: ['TJ  AUCH'] }),
      }),
    );
  });

  it('clears the courts of one type only', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'SPECIFIC');
    await user.click(screen.getByRole('checkbox', { name: "Cours d'appel" }));
    await user.click(screen.getByRole('checkbox', { name: 'Tribunaux judiciaires' }));
    await user.click(screen.getByRole('checkbox', { name: "Tribunal judiciaire d'Auch" }));
    await user.click(screen.getByRole('checkbox', { name: "Cour d'appel d'Agen" }));
    await user.click(screen.getByRole('button', { name: "Tout désélectionner parmi les cours d'appel" }));

    expect(screen.getByRole('checkbox', { name: "Tribunal judiciaire d'Auch" })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: "Cours d'appel" }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ targetCourts: ['TJ  AUCH'] }) }),
    );
  });

  it('adapts the guidelines for a court picked and drops the adaptation of a court unchecked', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'SPECIFIC');
    await user.click(screen.getByRole('checkbox', { name: 'Tribunaux judiciaires' }));
    expect(
      screen.queryByRole('button', { name: adaptationOf("Tribunal judiciaire d'Auch") }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: "Tribunal judiciaire d'Agen" }));
    await user.click(screen.getByRole('checkbox', { name: "Tribunal judiciaire d'Auch" }));
    await user.click(screen.getByRole('button', { name: adaptationOf("Tribunal judiciaire d'Agen") }));
    await user.click(screen.getByRole('button', { name: adaptationOf("Tribunal judiciaire d'Auch") }));
    expect(screen.getByRole('button', { name: adaptationOf("Tribunal judiciaire d'Auch") })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(create).not.toHaveBeenCalled();
    await user.click(screen.getByRole('checkbox', { name: "Tribunal judiciaire d'Agen" }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ guidelinesAdaptations: ['TJ  AUCH'], targetCourts: ['TJ  AUCH'] }),
      }),
    );
  });

  it('saves no adaptation for a court of a type unchecked', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    const agen = {
      id: 'CA  AGEN',
      label: "Cour d'appel d'Agen",
      shortLabel: 'CA Agen',
      type: 'COURT_OF_APPEAL',
    } as const;
    const auch = {
      id: 'TJ  AUCH',
      label: "Tribunal judiciaire d'Auch",
      shortLabel: 'TJ Auch',
      type: 'JUDICIAL_COURT',
    } as const;
    renderModal({
      ...SAVED,
      guidelinesAdaptations: [auch],
      guidelinesAdaptedPositions: [],
      targetCourts: [agen, auch],
      targetLabel: "Cour d'appel d'Agen et Tribunal judiciaire d'Auch",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('checkbox', { name: 'Tribunaux judiciaires' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ guidelinesAdaptations: [], targetCourts: ['CA  AGEN'] }),
      }),
    );
  });

  it('opens a call on the courts it adapts and saves one no longer adapted', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    const auch = {
      id: 'TJ  AUCH',
      label: "Tribunal judiciaire d'Auch",
      shortLabel: 'TJ Auch',
      type: 'JUDICIAL_COURT',
    } as const;
    renderModal({
      ...SAVED,
      guidelinesAdaptations: [auch],
      guidelinesAdaptedPositions: [],
      targetCourts: [auch],
      targetLabel: "Tribunal judiciaire d'Auch",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    });
    const user = userEvent.setup();

    expect(
      await screen.findByText(
        "Lignes directrices de gestion adaptées sur la durée d'affectation du poste actuel",
        { selector: 'span' },
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Afficher la liste des tribunaux judiciaires' }));
    await user.click(screen.getByRole('button', { name: adaptationOf("Tribunal judiciaire d'Auch") }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ guidelinesAdaptations: [] }) }),
    );
  });

  it('shows checked a court removed from the referential since the call targeted it', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetCourts: [
        { id: 'CA  AGEN', label: "Cour d'appel d'Agen", shortLabel: 'CA Agen', type: 'COURT_OF_APPEAL' },
        {
          id: 'TSA MAMOUDZOU',
          label: "Tribunal supérieur d'appel de Mamoudzou",
          shortLabel: 'TSA Mamoudzou',
          type: 'COURT_OF_APPEAL',
        },
      ],
      targetLabel: "Cour d'appel d'Agen et Tribunal supérieur d'appel de Mamoudzou",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: "Afficher la liste des cours d'appel" }));
    const removed = screen.getByRole('checkbox', { name: "Tribunal supérieur d'appel de Mamoudzou" });

    expect(removed).toBeChecked();
    await user.click(removed);
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ targetCourts: ['CA  AGEN'] }) }),
    );
  });

  it('creates a call for the Cour de cassation once a position is picked', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    const save = screen.getByRole('button', { name: "Créer l'appel à candidatures" });
    expect(save).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: 'Conseiller' }));
    await user.click(screen.getByRole('checkbox', { name: 'Premier président' }));
    await user.click(save);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ targetPositions: ['FIRST_PRESIDENT', 'COUNSELLOR'], type: 'CCASS' }),
      }),
    );
  });

  it('profiles a position picked with the precision of its duties and only one an auditor or a counsellor holds', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await user.click(screen.getByRole('checkbox', { name: 'Premier président' }));
    await user.click(screen.getByRole('checkbox', { name: 'Conseiller' }));
    await user.click(screen.getByRole('checkbox', { name: 'Auditeur 1er grade' }));
    expect(screen.queryByRole('button', { name: 'Premier président profilé' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Conseiller profilé' }));
    await user.click(screen.getByRole('button', { name: 'Auditeur 1er grade profilé' }));
    await user.type(
      screen.getByRole('textbox', { name: /^Précision du poste ?Conseiller ?Précision/ }),
      '  chargé de mission à la première présidence ',
    );
    await user.click(screen.getByRole('checkbox', { name: 'Auditeur 1er grade' }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          profiledPositions: [
            { position: 'COUNSELLOR', precision: 'chargé de mission à la première présidence' },
          ],
        }),
      }),
    );
  });

  it('adapts the guidelines for a position picked and drops the adaptation of a position unchecked', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await user.click(screen.getByRole('checkbox', { name: 'Premier président' }));
    await user.click(screen.getByRole('checkbox', { name: 'Conseiller' }));
    await user.click(screen.getByRole('checkbox', { name: 'Auditeur 1er grade' }));
    await user.click(
      screen.getByRole('button', { name: 'Conseiller lignes directrices de gestion adaptées' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Auditeur 1er grade lignes directrices de gestion adaptées' }),
    );
    await user.click(screen.getByRole('checkbox', { name: 'Conseiller' }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          guidelinesAdaptedPositions: ['AUDITOR_FIRST_GRADE'],
          targetPositions: ['FIRST_PRESIDENT', 'AUDITOR_FIRST_GRADE'],
        }),
      }),
    );
  });

  it('opens a call on the positions it adapts the guidelines for and saves one no longer adapted', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    const counsellor = { id: 'COUNSELLOR', label: 'Conseiller' } as const;
    renderModal({
      ...SAVED,
      guidelinesAdaptedPositions: [counsellor],
      targetLabel: 'Conseiller',
      targetPositions: [counsellor],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });

    const user = userEvent.setup();
    const adapted = await screen.findByRole('button', {
      name: 'Conseiller lignes directrices de gestion adaptées',
    });

    expect(adapted).toHaveAttribute('aria-pressed', 'true');
    await user.click(adapted);
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ guidelinesAdaptedPositions: [] }) }),
    );
  });

  it('opens a call on the positions it profiles and saves one no longer profiled', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    const counsellor = { id: 'COUNSELLOR', label: 'Conseiller' } as const;
    renderModal({
      ...SAVED,
      profiledPositions: [
        {
          position: counsellor,
          precision: 'affecté au service de documentation',
          precisionLabel: 'Précision du poste profilé de conseiller',
        },
      ],
      targetLabel: 'Conseiller',
      targetPositions: [counsellor],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();
    const profiled = await screen.findByRole('button', { name: 'Conseiller profilé' });

    expect(profiled).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('textbox', { name: /^Précision du poste ?Conseiller ?Précision/ })).toHaveValue(
      'affecté au service de documentation',
    );
    await user.click(profiled);
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ profiledPositions: [] }) }),
    );
  });

  it.each([true, false])(
    'requires the dates and each precision only while the document prints them: %s',
    async (documentMetadataRequired) => {
      const counsellor = { id: 'COUNSELLOR', label: 'Conseiller' } as const;
      renderModal({
        ...SAVED,
        documentMetadataRequired,
        profiledPositions: [
          {
            position: counsellor,
            precision: null,
            precisionLabel: 'Précision du poste profilé de conseiller',
          },
        ],
        targetLabel: 'Conseiller',
        targetPositions: [counsellor],
        type: { id: 'CCASS', label: 'Cour de cassation' },
        typeInSentence: 'de la Cour de cassation',
      });
      const fields = [
        await screen.findByRole('textbox', { name: /^Précision du poste ?Conseiller/ }),
        screen.getByLabelText(/Date de publication/),
        screen.getByLabelText(/Date limite/),
      ];

      expect(fields.map((field) => field.hasAttribute('required'))).toEqual([
        documentMetadataRequired,
        documentMetadataRequired,
        documentMetadataRequired,
      ]);
    },
  );

  it('gives back the precision of a position profiled again after a click by mistake', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await user.click(screen.getByRole('checkbox', { name: 'Conseiller' }));
    const profiled = screen.getByRole('button', { name: 'Conseiller profilé' });
    await user.click(profiled);
    await user.type(
      screen.getByRole('textbox', { name: /^Précision du poste ?Conseiller ?Précision/ }),
      'chargé de mission',
    );
    await user.click(profiled);
    await user.click(profiled);

    expect(screen.getByRole('textbox', { name: /^Précision du poste ?Conseiller ?Précision/ })).toHaveValue(
      'chargé de mission',
    );
  });
});
