import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type UserEvent, userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';
import type { CreateAppelACandidaturesDto, FoundAppelACandidaturesFormDto } from '@api/types';
import type { AppelACandidatures } from '@queries/appels-a-candidatures.queries';

import { AppelACandidaturesModal } from './AppelACandidaturesModal';

const FORM: FoundAppelACandidaturesFormDto = {
  commentMaxLength: 50_000,
  dateRange: { max: '2100-12-31', min: '2000-01-01' },
  generalAppelHeads: [
    { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
    { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
  ],
  postePrecisionMaxLength: 500,
  targetJuridictionTypes: [
    {
      juridictions: [
        { id: 'CA  AGEN', label: "Cour d'appel d'Agen", shortLabel: 'CA Agen', type: 'COUR_D_APPEL' },
        { id: 'CA  LYON', label: "Cour d'appel de Lyon", shortLabel: 'CA Lyon', type: 'COUR_D_APPEL' },
        {
          id: 'TSA SAINT PIERRE ET MIQUELON',
          label: "Tribunal supérieur d'appel de Saint-Pierre et Miquelon",
          shortLabel: 'TSA Saint-Pierre et Miquelon',
          type: 'COUR_D_APPEL',
        },
      ],
      type: { id: 'COUR_D_APPEL', label: "Cours d'appel" },
      typeInSentence: "cours d'appel",
    },
    {
      juridictions: [
        {
          id: 'TJ  AGEN',
          label: "Tribunal judiciaire d'Agen",
          shortLabel: 'TJ Agen',
          type: 'TRIBUNAL_JUDICIAIRE',
        },
        {
          id: 'TJ  AUCH',
          label: "Tribunal judiciaire d'Auch",
          shortLabel: 'TJ Auch',
          type: 'TRIBUNAL_JUDICIAIRE',
        },
        {
          id: 'TPI NOUMEA',
          label: 'Tribunal de première instance de Nouméa',
          shortLabel: 'TPI Nouméa',
          type: 'TRIBUNAL_JUDICIAIRE',
        },
      ],
      type: { id: 'TRIBUNAL_JUDICIAIRE', label: 'Tribunaux judiciaires' },
      typeInSentence: 'tribunaux judiciaires',
    },
  ],
  targetPostes: [
    {
      chamber: null,
      fonction: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
      label: 'Premier président',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'premier président',
    },
    {
      chamber: { id: 'SOCIAL', label: 'Chambre sociale' },
      fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      label: 'Président de la chambre sociale',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la chambre sociale',
    },
    {
      chamber: { id: 'CRIMINAL', label: 'Chambre criminelle' },
      fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      label: 'Président de la chambre criminelle',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la chambre criminelle',
    },
    {
      chamber: null,
      fonction: { id: 'COUNSELLOR', label: 'Conseiller' },
      label: 'Conseiller',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'conseiller',
    },
    {
      chamber: null,
      fonction: { id: 'COUNSELLOR', label: 'Conseiller' },
      label: 'Conseiller (profilé)',
      postesProfiles: [],
      profiled: true,
      repeatable: true,
      titleInSentence: 'conseiller',
    },
    {
      chamber: null,
      fonction: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
      label: 'Auditeur 1er grade',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'auditeur 1er grade',
    },
    {
      chamber: null,
      fonction: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
      label: 'Auditeur 1er grade (profilé)',
      postesProfiles: [],
      profiled: true,
      repeatable: true,
      titleInSentence: 'auditeur 1er grade',
    },
  ],
  types: [
    {
      type: { id: 'GENERAL', label: 'Général' },
      scope: "Vise la présidence de toutes les cours d'appel, de tous les tribunaux judiciaires ou des deux",
      targetPick: 'JURIDICTION_TYPES',
    },
    {
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      scope: 'Vise la présidence des juridictions choisies',
      targetPick: 'JURIDICTIONS',
    },
    {
      type: { id: 'CCASS', label: 'Cour de cassation' },
      scope: 'Vise les postes de la Cour de cassation choisis',
      targetPick: 'POSTES',
    },
  ],
};

const SAVED = {
  activeCandidatureCount: 0,
  canChange: true,
  canChangeType: true,
  canDelete: true,
  canGenerateDocument: false,
  canListCandidatures: false,
  canPublish: false,
  changeNeedsConfirmation: false,
  comment: null,
  createdOn: { day: 20, month: 11, year: 2026 },
  deadline: null,
  deletionRefusal: null,
  document: null,
  documentMetadataRequired: false,
  guidelinesAdaptations: [],
  history: [],
  id: 'appel-1',
  lastUpdate: null,
  publicationRefusal: null,
  published: null,
  publishedOn: null,
  guidelinesAdaptationCheckRequired: false,
  status: { id: 'UNPUBLISHED', label: 'Non publié' },
  targetJuridictions: [],
  targetJuridictionTypes: [
    { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
    { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
  ],
  targetLabel: "Cours d'appel et tribunaux judiciaires",
  targetPostes: [],
  type: { id: 'GENERAL', label: 'Général' },
  typeChangeRefusal: null,
  typeInSentence: 'général',
} satisfies AppelACandidatures;

type SavedPoste = AppelACandidatures['targetPostes'][number];
type SentPoste = NonNullable<CreateAppelACandidaturesDto['targetPostes']>[number];

/** a poste the appel targets as the API serves it */
function savedPoste(poste: Pick<SavedPoste, 'fonction' | 'id'> & Partial<SavedPoste>): SavedPoste {
  return {
    adaptsGuidelines: false,
    chamber: null,
    label: poste.profiled ? `${poste.fonction.label} (profilé)` : poste.fonction.label,
    posteProfileId: null,
    precision: null,
    precisionLabel: poste.profiled
      ? `Précision du poste profilé de ${poste.fonction.label.toLowerCase()}`
      : null,
    profiled: false,
    title: poste.fonction.label,
    ...poste,
  };
}

/** a poste as the form sends it: a new one has no id yet */
function sentPoste(poste: Pick<SentPoste, 'fonction'> & Partial<SentPoste>): SentPoste {
  return {
    adaptsGuidelines: false,
    chamber: null,
    id: null,
    posteProfileId: null,
    precision: null,
    profiled: false,
    ...poste,
  };
}

/** picks the poste in the list left blank or else in a new one */
async function addPoste(user: UserEvent, poste: string) {
  const blank = () =>
    screen
      .queryAllByRole<HTMLSelectElement>('combobox', { name: 'Intitulé du poste' })
      .find(({ value }) => value === '');
  if (!blank()) await user.click(screen.getByRole('button', { name: 'Ajouter un poste' }));
  await user.selectOptions(blank() as HTMLSelectElement, poste);
}

function posteList(name: string): HTMLSelectElement {
  return within(screen.getByRole('group', { name })).getByRole('combobox', { name: 'Intitulé du poste' });
}

function profiledField(): HTMLInputElement {
  return screen.getByRole('combobox', { name: /^Intitulé du poste profilé/ });
}

const KNOWN_POSTE = {
  id: 'b3c4d5e6-f7a8-4b9c-8d0e-1f2a3b4c5d6e',
  lastAppel: { publishedOn: { day: 1, month: 11, year: 2026 } },
  precision: 'chargé de mission auprès du SDER',
};

const OTHER_POSTE = {
  ...KNOWN_POSTE,
  id: 'c4d5e6f7-a8b9-4c0d-9e1f-2a3b4c5d6e7f',
  precision: 'chargé de mission auprès du SDER et du rapport',
};

function suggesting(...postesProfiles: (typeof KNOWN_POSTE)[]) {
  return {
    data: {
      ...FORM,
      targetPostes: FORM.targetPostes.map((option) =>
        option.label === 'Conseiller (profilé)' ? { ...option, postesProfiles } : option,
      ),
    },
  } as never;
}

function adaptationOf(juridiction: string): string {
  return `Adapter les lignes directrices de gestion sur la durée d'affectation du poste actuel pour ${juridiction}`;
}

/** what the client of the API throws on a 400 or a 409 naming what to fix */
function refusal(validationError: string, status: 400 | 409 = 400): unknown {
  try {
    httpAssert(Response.json({ validationError }, { status }));
  } catch (error) {
    return error;
  }
}

function renderModal(edited: AppelACandidatures | null = null) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  const onClose = vi.fn();
  const modal = (appel: AppelACandidatures | null) => (
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <AppelACandidaturesModal edited={appel} onClose={onClose} onClosed={vi.fn()} open />
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>
  );
  const { rerender } = render(modal(edited));

  /** the appel loaded again while the modal stays open, as after a refusal */
  const reload = (appel: AppelACandidatures) => rerender(modal(appel));
  return { onClose, reload };
}

describe('AppelACandidaturesModal', () => {
  beforeEach(() => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue({
      data: FORM,
    } as never);
  });
  afterEach(() => vi.restoreAllMocks());

  it('creates a general appel on the heads it keeps checked without the dates left empty', async () => {
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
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
          publishedOn: null,
          targetJuridictions: [],
          targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'],
          targetPostes: [],
          type: 'GENERAL',
        },
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('waits for a head checked before creating a general appel', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'GENERAL');
    await user.click(screen.getByRole('checkbox', { name: "Premiers présidents de cour d'appel" }));
    await user.click(screen.getByRole('checkbox', { name: 'Présidents de tribunal judiciaire' }));

    expect(screen.getByRole('button', { name: "Créer l'appel à candidatures" })).toBeDisabled();
  });

  it('asks for the candidature period before the type of the appel', async () => {
    renderModal();

    const type = await screen.findByRole('combobox', { name: /Type d'appel/ });
    expect(
      screen.getByLabelText(/Date de publication/).compareDocumentPosition(type) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('stays open and says so when the creation fails', async () => {
    vi.spyOn($api.appelsACandidatures, 'createAppelACandidatures').mockRejectedValue(new Error('500'));
    const { onClose } = renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'GENERAL');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La création a échoué, réessayez');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('tells why the API refuses the appel', async () => {
    vi.spyOn($api.appelsACandidatures, 'createAppelACandidatures').mockRejectedValue(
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

  it('updates the appel it opens on with the values it holds', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockResolvedValue({ data: undefined } as never);
    const { onClose } = renderModal({
      ...SAVED,
      comment: 'Postes vacants',
      deadline: { day: 15, month: 1, year: 2027 },
      publishedOn: { day: 1, month: 12, year: 2026 },
      targetJuridictionTypes: [{ id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' }],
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
          publishedOn: '2026-12-01',
          targetJuridictions: [],
          targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'],
          targetPostes: [],
          type: 'GENERAL',
        },
        path: { appelId: 'appel-1' },
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the type of a published appel, tells why and saves another field with it', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      canChangeType: false,
      status: { id: 'PUBLISHED', label: 'Publié' },
      targetJuridictions: [
        {
          id: 'TJ  AUCH',
          label: "Tribunal judiciaire d'Auch",
          shortLabel: 'TJ Auch',
          type: 'TRIBUNAL_JUDICIAIRE',
        },
      ],
      targetLabel: "Tribunal judiciaire d'Auch",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeChangeRefusal: "Le type d'un appel publié ne peut plus être changé",
      typeInSentence: 'spécifique',
    });
    const user = userEvent.setup();
    const type = await screen.findByRole('combobox', { name: /Type d'appel/ });

    expect(type).toBeDisabled();
    expect(type).toHaveValue('SPECIFIC');
    expect(type).toHaveAccessibleDescription("Le type d'un appel publié ne peut plus être changé");
    expect(screen.getByText('Vise la présidence des juridictions choisies')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Commentaire' }), 'Postes vacants');
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ comment: 'Postes vacants', type: 'SPECIFIC' }),
      }),
    );
  });

  it('gives back the type the appel keeps once published while the modal was open, and saves the other fields with it', async () => {
    const typeKept = "Le type d'un appel publié ne peut plus être changé";
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockRejectedValueOnce(refusal(typeKept, 409))
      .mockResolvedValueOnce({ data: undefined } as never);
    const specific = {
      ...SAVED,
      targetJuridictions: [
        {
          id: 'TJ  AUCH',
          label: "Tribunal judiciaire d'Auch",
          shortLabel: 'TJ Auch',
          type: 'TRIBUNAL_JUDICIAIRE',
        },
      ],
      targetLabel: "Tribunal judiciaire d'Auch",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    } satisfies AppelACandidatures;
    const { onClose, reload } = renderModal(specific);
    const user = userEvent.setup();

    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), 'Postes vacants');
    await user.selectOptions(screen.getByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller');
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(typeKept);
    reload({
      ...specific,
      canChangeType: false,
      status: { id: 'PUBLISHED', label: 'Publié' },
      typeChangeRefusal: typeKept,
    });

    expect(screen.getByRole('combobox', { name: /Type d'appel/ })).toHaveValue('SPECIFIC');
    expect(screen.queryByRole('group', { name: 'Conseiller' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          comment: 'Postes vacants',
          targetJuridictions: ['TJ  AUCH'],
          targetPostes: [],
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
        isGenerated: true,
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

  it('checks both heads of a specific appel turned into a general one', async () => {
    renderModal({
      ...SAVED,
      targetJuridictions: [
        { id: 'CA  AGEN', label: "Cour d'appel d'Agen", shortLabel: 'CA Agen', type: 'COUR_D_APPEL' },
      ],
      targetJuridictionTypes: [],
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
    const coursDAppel = await screen.findByRole('checkbox', {
      name: "Premiers présidents de cour d'appel",
    });

    await user.click(coursDAppel);
    await user.click(coursDAppel);

    expect(screen.getByRole('button', { name: 'Enregistrer les modifications' })).toBeDisabled();
  });

  it('opens an appel for the Cour de cassation on its postes and saves a chamber president added', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetLabel: 'Premier président et Conseiller',
      targetPostes: [
        savedPoste({ fonction: { id: 'FIRST_PRESIDENT', label: 'Premier président' }, id: 'poste-1' }),
        savedPoste({ fonction: { id: 'COUNSELLOR', label: 'Conseiller' }, id: 'poste-2' }),
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();
    await screen.findByRole('group', { name: /^Postes cibles/ });
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications' });

    expect(posteList('Premier président')).toHaveDisplayValue('Premier président');
    expect(posteList('Conseiller')).toHaveDisplayValue('Conseiller');
    await addPoste(user, 'Président de la chambre sociale');
    await user.click(
      screen.getByRole('button', { name: 'Retirer le poste de Président de la chambre sociale' }),
    );
    expect(save).toBeDisabled();
    await addPoste(user, 'Président de la chambre sociale');
    await user.click(save);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({ fonction: 'FIRST_PRESIDENT', id: 'poste-1' }),
            sentPoste({ chamber: 'SOCIAL', fonction: 'CHAMBER_PRESIDENT' }),
            sentPoste({ fonction: 'COUNSELLOR', id: 'poste-2' }),
          ],
        }),
      }),
    );
  });

  it('changes the poste of a list in place and drops the precision of a poste no longer profiled', async () => {
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'chargé de mission');
    await user.tab();
    await user.selectOptions(posteList('Conseiller (profilé)'), 'Premier président');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(screen.getAllByRole('combobox', { name: 'Intitulé du poste' })).toHaveLength(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ targetPostes: [sentPoste({ fonction: 'FIRST_PRESIDENT' })] }),
      }),
    );
  });

  it('greys in the other lists a poste the appel targets once but offers a profiled poste again', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Président de la chambre sociale');
    await addPoste(user, 'Conseiller (profilé)');
    await user.click(screen.getByRole('button', { name: 'Ajouter un poste' }));
    const blank = posteList('le poste à choisir');

    expect(
      within(posteList('Président de la chambre sociale')).getByRole('option', {
        name: 'Président de la chambre sociale',
      }),
    ).toBeEnabled();
    expect(within(blank).getByRole('option', { name: 'Président de la chambre sociale' })).toBeDisabled();
    expect(within(blank).getByRole('option', { name: 'Président de la chambre criminelle' })).toBeEnabled();
    expect(within(blank).getByRole('option', { name: 'Conseiller (profilé)' })).toBeEnabled();
  });

  it('numbers the postes of the same name and gives the focus to the button that adds one once a poste is removed', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await addPoste(user, 'Conseiller (profilé)');
    await user.click(screen.getByRole('button', { name: 'Retirer le poste de Conseiller (profilé) n° 1' }));

    expect(screen.getByRole('group', { name: 'Conseiller (profilé)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter un poste' })).toHaveFocus();
  });

  it('creates a specific appel once a juridiction found by a search is picked', async () => {
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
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
        body: expect.objectContaining({ targetJuridictions: ['TJ  AUCH'], type: 'SPECIFIC' }),
      }),
    );
  });

  it('waits for a juridiction in each type checked before creating a specific appel', async () => {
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

  it('opens a specific appel on its juridictions and gives back those of a type checked again but saves none of a type unchecked', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetJuridictions: [
        { id: 'CA  AGEN', label: "Cour d'appel d'Agen", shortLabel: 'CA Agen', type: 'COUR_D_APPEL' },
        {
          id: 'TJ  AUCH',
          label: "Tribunal judiciaire d'Auch",
          shortLabel: 'TJ Auch',
          type: 'TRIBUNAL_JUDICIAIRE',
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
        body: expect.objectContaining({ targetJuridictions: ['TJ  AUCH'] }),
      }),
    );
  });

  it('clears the juridictions of one type only', async () => {
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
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
      expect.objectContaining({ body: expect.objectContaining({ targetJuridictions: ['TJ  AUCH'] }) }),
    );
  });

  it('adapts the guidelines for a juridiction picked and drops the adaptation of a juridiction unchecked', async () => {
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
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
        body: expect.objectContaining({
          guidelinesAdaptations: ['TJ  AUCH'],
          targetJuridictions: ['TJ  AUCH'],
        }),
      }),
    );
  });

  it('saves no adaptation for a juridiction of a type unchecked', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockResolvedValue({ data: undefined } as never);
    const agen = {
      id: 'CA  AGEN',
      label: "Cour d'appel d'Agen",
      shortLabel: 'CA Agen',
      type: 'COUR_D_APPEL',
    } as const;
    const auch = {
      id: 'TJ  AUCH',
      label: "Tribunal judiciaire d'Auch",
      shortLabel: 'TJ Auch',
      type: 'TRIBUNAL_JUDICIAIRE',
    } as const;
    renderModal({
      ...SAVED,
      guidelinesAdaptations: [auch],
      targetJuridictions: [agen, auch],
      targetLabel: "Cour d'appel d'Agen et Tribunal judiciaire d'Auch",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('checkbox', { name: 'Tribunaux judiciaires' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ guidelinesAdaptations: [], targetJuridictions: ['CA  AGEN'] }),
      }),
    );
  });

  it('opens an appel on the juridictions it adapts and saves one no longer adapted', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockResolvedValue({ data: undefined } as never);
    const auch = {
      id: 'TJ  AUCH',
      label: "Tribunal judiciaire d'Auch",
      shortLabel: 'TJ Auch',
      type: 'TRIBUNAL_JUDICIAIRE',
    } as const;
    renderModal({
      ...SAVED,
      guidelinesAdaptations: [auch],
      targetJuridictions: [auch],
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

  it('shows checked a juridiction removed from the referential since the appel targeted it', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetJuridictions: [
        { id: 'CA  AGEN', label: "Cour d'appel d'Agen", shortLabel: 'CA Agen', type: 'COUR_D_APPEL' },
        {
          id: 'TSA MAMOUDZOU',
          label: "Tribunal supérieur d'appel de Mamoudzou",
          shortLabel: 'TSA Mamoudzou',
          type: 'COUR_D_APPEL',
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
      expect.objectContaining({ body: expect.objectContaining({ targetJuridictions: ['CA  AGEN'] }) }),
    );
  });

  it('creates an appel for the Cour de cassation on the postes added in the order of the form', async () => {
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    const save = screen.getByRole('button', { name: "Créer l'appel à candidatures" });
    expect(save).toBeDisabled();
    await addPoste(user, 'Conseiller');
    await addPoste(user, 'Premier président');
    await user.click(save);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [sentPoste({ fonction: 'FIRST_PRESIDENT' }), sentPoste({ fonction: 'COUNSELLOR' })],
          type: 'CCASS',
        }),
      }),
    );
  });

  it('profiles a poste added as such with the precision typed for a new poste', async () => {
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await addPoste(user, 'Conseiller');

    expect(
      within(screen.getByRole('group', { name: 'Conseiller' })).queryByRole('combobox', {
        name: /^Intitulé du poste profilé/,
      }),
    ).not.toBeInTheDocument();
    await user.type(profiledField(), '  chargé de mission à la première présidence {Enter}');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({ fonction: 'COUNSELLOR' }),
            sentPoste({
              fonction: 'COUNSELLOR',
              precision: 'chargé de mission à la première présidence',
              profiled: true,
            }),
          ],
        }),
      }),
    );
  });

  it('picks again a profiled poste another appel added from the list that gives the date of its last appel', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    expect(screen.getByText('Dernier appel : 1er novembre 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));

    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({
              fonction: 'COUNSELLOR',
              posteProfileId: KNOWN_POSTE.id,
              precision: KNOWN_POSTE.precision,
              profiled: true,
            }),
          ],
        }),
      }),
    );
  });

  it('names the known poste its precision names once the field is left whatever its case', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'Chargé de mission auprès du SDER');
    await user.tab();
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({
              fonction: 'COUNSELLOR',
              posteProfileId: KNOWN_POSTE.id,
              precision: KNOWN_POSTE.precision,
              profiled: true,
            }),
          ],
        }),
      }),
    );
  });

  it('corrects the precision of a profiled poste picked again and keeps its poste', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Corriger l'intitulé/ }));
    await user.keyboard(' et du rapport{Enter}');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({
              fonction: 'COUNSELLOR',
              posteProfileId: KNOWN_POSTE.id,
              precision: 'chargé de mission auprès du SDER et du rapport',
              profiled: true,
            }),
          ],
        }),
      }),
    );
  });

  it.each([
    ['saves a correction left open', [], 'chargé de mission auprès du SDER et du rapport'],
    [
      'gives back the precision once a correction is cancelled',
      ['Annuler la correction'],
      KNOWN_POSTE.precision,
    ],
  ])('%s', async (_, clicked, precision) => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Corriger l'intitulé/ }));
    await user.keyboard(' et du rapport');
    for (const name of clicked) await user.click(screen.getByRole('button', { name }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({ fonction: 'COUNSELLOR', posteProfileId: KNOWN_POSTE.id, precision, profiled: true }),
          ],
        }),
      }),
    );
  });

  it('keeps the field and its text once it is left without a choice', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'chef du SRI');
    await user.tab();

    expect(profiledField()).toHaveValue('chef du SRI');
    expect(screen.queryByText(/^L'appel vise un conseiller/)).toBeNull();
  });

  it('changes only the case of a new precision', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'chef du sri{Enter}');
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));
    await user.keyboard('chef du SRI{Enter}');

    expect(screen.getByText(/^L'appel vise un conseiller/)).toHaveTextContent(
      "L'appel vise un conseiller chef du SRI.",
    );
  });

  it('withdraws a profiled poste from the list and undoes it from the message under the field', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    const withdraw = vi
      .spyOn($api.appelsACandidatures, 'withdrawPosteProfile')
      .mockResolvedValue({} as never);
    const restore = vi.spyOn($api.appelsACandidatures, 'restorePosteProfile').mockResolvedValue({} as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    const field = profiledField();
    await user.type(field, 'sder');
    await user.click(screen.getByRole('gridcell', { name: `Ne plus proposer "${KNOWN_POSTE.precision}"` }));
    const status = screen.getByRole('status');
    await waitFor(() =>
      expect(status).toHaveTextContent(`"${KNOWN_POSTE.precision}" n'est plus proposé aux prochains appels`),
    );
    await user.click(within(status).getByRole('button', { name: 'Annuler' }));

    await waitFor(() =>
      expect(status).toHaveTextContent(
        new RegExp(`^"${KNOWN_POSTE.precision}" est de nouveau proposé aux prochains appels$`),
      ),
    );
    expect(field).toHaveFocus();
    expect({
      restored: restore.mock.calls[0]?.[0].path,
      withdrawn: withdraw.mock.calls[0]?.[0].path,
    }).toEqual({
      restored: { posteProfileId: KNOWN_POSTE.id },
      withdrawn: { posteProfileId: KNOWN_POSTE.id },
    });
  });

  it('says the poste a line picks and gives the focus to the link that picks another one', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));

    expect(screen.getByText(/^L'appel vise un conseiller/)).toHaveTextContent(
      "L'appel vise un conseiller chargé de mission auprès du SDER.",
    );
    expect(screen.getByRole('button', { name: /^Choisir un autre poste/ })).toHaveFocus();
  });

  it('picks another poste from the field filled with the precision and selected', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));

    const field = profiledField();
    expect(field).toHaveValue(KNOWN_POSTE.precision);
    expect(field).toHaveFocus();
    await user.keyboard('chargé de mission à la première présidence{Enter}');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({
              fonction: 'COUNSELLOR',
              posteProfileId: null,
              precision: 'chargé de mission à la première présidence',
              profiled: true,
            }),
          ],
        }),
      }),
    );
  });

  it.each([
    ['names it the same', [KNOWN_POSTE]],
    [
      'names it otherwise',
      [{ ...KNOWN_POSTE, precision: 'chargé de mission auprès du service de documentation' }],
    ],
    ['no longer offers it', []],
  ])('keeps the poste of a line left unchanged whose suggestion %s', async (_, postesProfiles) => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(...postesProfiles),
    );
    renderModal({
      ...SAVED,
      targetLabel: 'Conseiller (profilé)',
      targetPostes: [
        savedPoste({
          fonction: { id: 'COUNSELLOR', label: 'Conseiller' },
          id: 'poste-1',
          posteProfileId: KNOWN_POSTE.id,
          precision: KNOWN_POSTE.precision,
          profiled: true,
        }),
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /^Choisir un autre poste/ }));
    await user.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: /^Corriger l'intitulé/ })).toBeInTheDocument();
  });

  it('gives back its poste to a line once Escape cancels the choice of another one and keeps the modal open', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));

    // jsdom does not close a dialog on Escape: a key let through would close the modal in a browser
    expect(fireEvent.keyDown(profiledField(), { key: 'Escape' })).toBe(false);
    expect(screen.getByRole('button', { name: /^Corriger l'intitulé/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Choisir un autre poste/ })).toHaveFocus();
  });

  it('gives back its precision to a poste once Escape cancels its correction and keeps the modal open', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Corriger l'intitulé/ }));
    await user.keyboard(' et du rapport');

    expect(fireEvent.keyDown(screen.getByLabelText('Intitulé corrigé'), { key: 'Escape' })).toBe(false);
    expect(screen.getByText(/^L'appel vise un conseiller/)).toHaveTextContent(
      "L'appel vise un conseiller chargé de mission auprès du SDER.",
    );
    expect(screen.getByRole('button', { name: /^Corriger l'intitulé/ })).toHaveFocus();
  });

  it('keeps the text typed to pick another poste once Escape closes the list', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));
    await user.keyboard('sder');
    expect(screen.getByRole('grid')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('grid')).toBeNull();
    expect(profiledField()).toHaveValue('sder');
  });

  it('keeps the poste of a line that withdraws another one from the list while picking', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE, OTHER_POSTE),
    );
    vi.spyOn($api.appelsACandidatures, 'withdrawPosteProfile').mockResolvedValue({} as never);
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(
      screen.getAllByRole('gridcell', { name: /^chargé de mission auprès du SDER/ })[0] as HTMLElement,
    );
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));
    await user.keyboard(KNOWN_POSTE.precision);
    await user.click(screen.getByRole('gridcell', { name: `Ne plus proposer "${OTHER_POSTE.precision}"` }));
    await screen.findByText(`"${OTHER_POSTE.precision}" n'est plus proposé aux prochains appels`);
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({
              fonction: 'COUNSELLOR',
              posteProfileId: KNOWN_POSTE.id,
              precision: KNOWN_POSTE.precision,
              profiled: true,
            }),
          ],
        }),
      }),
    );
  });

  it('reaches with the arrows every suggestion and the precision typed', async () => {
    const other = {
      ...KNOWN_POSTE,
      id: 'c4d5e6f7-a8b9-4c0d-9e1f-2a3b4c5d6e7f',
      precision: 'chargé de mission auprès du SRI',
    };
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE, other),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'mission');
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('gridcell', { name: /^Utiliser l'intitulé "mission"/ })).toHaveAttribute(
      'data-highlighted',
    );
    await user.keyboard('{ArrowUp}{Enter}');

    expect(screen.getByText(/^L'appel vise un conseiller/)).toHaveTextContent(
      "L'appel vise un conseiller chargé de mission auprès du SRI.",
    );
  });

  it('drops the poste of a line whose field is left empty', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));
    await user.clear(profiledField());
    await user.tab();
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [sentPoste({ fonction: 'COUNSELLOR', posteProfileId: null, profiled: true })],
        }),
      }),
    );
  });

  it('keeps the poste of a line whose document prints the precision once its field is emptied', async () => {
    renderModal({
      ...SAVED,
      documentMetadataRequired: true,
      targetLabel: 'Conseiller (profilé)',
      targetPostes: [
        savedPoste({
          fonction: { id: 'COUNSELLOR', label: 'Conseiller' },
          id: 'poste-1',
          posteProfileId: KNOWN_POSTE.id,
          precision: KNOWN_POSTE.precision,
          profiled: true,
        }),
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /^Choisir un autre poste/ }));
    await user.clear(profiledField());
    await user.keyboard('{Enter}');

    expect(screen.getByText(/^L'appel vise un conseiller/)).toHaveTextContent(KNOWN_POSTE.precision);
  });

  it('leaves out of the list of a line the profiled poste another line of the appel picks', async () => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue(
      suggesting(KNOWN_POSTE),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await addPoste(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');

    expect(
      screen.queryByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }),
    ).not.toBeInTheDocument();
  });

  it('adapts the guidelines for a poste and drops a poste removed', async () => {
    const create = vi
      .spyOn($api.appelsACandidatures, 'createAppelACandidatures')
      .mockResolvedValue({ data: { id: 'appel-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    for (const poste of ['Premier président', 'Conseiller', 'Auditeur 1er grade'])
      await addPoste(user, poste);
    for (const poste of ['Conseiller', 'Auditeur 1er grade'])
      await user.click(screen.getByRole('button', { name: adaptationOf(poste) }));
    await user.click(screen.getByRole('button', { name: 'Retirer le poste d’Auditeur 1er grade' }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [
            sentPoste({ fonction: 'FIRST_PRESIDENT' }),
            sentPoste({ adaptsGuidelines: true, fonction: 'COUNSELLOR' }),
          ],
        }),
      }),
    );
  });

  it('opens an appel on a poste it adapts the guidelines for and saves it no longer adapted', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidatures')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetLabel: 'Conseiller',
      targetPostes: [
        savedPoste({
          adaptsGuidelines: true,
          fonction: { id: 'COUNSELLOR', label: 'Conseiller' },
          id: 'poste-1',
        }),
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();
    const adapted = await screen.findByRole('button', { name: adaptationOf('Conseiller') });

    expect(adapted).toHaveAttribute('aria-pressed', 'true');
    await user.click(adapted);
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPostes: [sentPoste({ fonction: 'COUNSELLOR', id: 'poste-1' })],
        }),
      }),
    );
  });

  it.each([true, false])(
    'requires the dates and each precision only while the document prints them: %s',
    async (documentMetadataRequired) => {
      renderModal({
        ...SAVED,
        documentMetadataRequired,
        targetLabel: 'Conseiller (profilé)',
        targetPostes: [
          savedPoste({ fonction: { id: 'COUNSELLOR', label: 'Conseiller' }, id: 'poste-1', profiled: true }),
        ],
        type: { id: 'CCASS', label: 'Cour de cassation' },
        typeInSentence: 'de la Cour de cassation',
      });
      const fields = [
        await screen.findByRole('combobox', { name: /^Intitulé du poste profilé/ }),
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
});
