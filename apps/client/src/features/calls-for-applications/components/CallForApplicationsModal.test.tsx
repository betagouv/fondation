import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type UserEvent, userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';
import type { CreateCallForApplicationsDto, FoundCallForApplicationsFormDto } from '@api/types';
import type { CallForApplications } from '@queries/calls-for-applications.queries';

import { CallForApplicationsModal } from './CallForApplicationsModal';

const FORM: FoundCallForApplicationsFormDto = {
  commentMaxLength: 50_000,
  dateRange: { max: '2100-12-31', min: '2000-01-01' },
  generalCallHeads: [
    { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
    { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
  ],
  positionPrecisionMaxLength: 500,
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
  targetPositions: [
    {
      chamber: null,
      label: 'Premier président',
      position: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
      profiled: false,
      profiledPosts: [],
      repeatable: false,
      titleInSentence: 'premier président',
    },
    {
      chamber: { id: 'SOCIAL', label: 'Chambre sociale' },
      label: 'Président de la chambre sociale',
      position: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      profiled: false,
      profiledPosts: [],
      repeatable: false,
      titleInSentence: 'président de la chambre sociale',
    },
    {
      chamber: { id: 'CRIMINAL', label: 'Chambre criminelle' },
      label: 'Président de la chambre criminelle',
      position: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      profiled: false,
      profiledPosts: [],
      repeatable: false,
      titleInSentence: 'président de la chambre criminelle',
    },
    {
      chamber: null,
      label: 'Conseiller',
      position: { id: 'COUNSELLOR', label: 'Conseiller' },
      profiled: false,
      profiledPosts: [],
      repeatable: false,
      titleInSentence: 'conseiller',
    },
    {
      chamber: null,
      label: 'Conseiller (profilé)',
      position: { id: 'COUNSELLOR', label: 'Conseiller' },
      profiled: true,
      profiledPosts: [],
      repeatable: true,
      titleInSentence: 'conseiller',
    },
    {
      chamber: null,
      label: 'Auditeur 1er grade',
      position: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
      profiled: false,
      profiledPosts: [],
      repeatable: false,
      titleInSentence: 'auditeur 1er grade',
    },
    {
      chamber: null,
      label: 'Auditeur 1er grade (profilé)',
      position: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
      profiled: true,
      profiledPosts: [],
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
      targetPick: 'POSITIONS',
    },
  ],
};

const SAVED = {
  activeApplicationCount: 0,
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
  history: [],
  id: 'call-1',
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
  targetPositions: [],
  type: { id: 'GENERAL', label: 'Général' },
  typeChangeRefusal: null,
  typeInSentence: 'général',
} satisfies CallForApplications;

type SavedPost = CallForApplications['targetPositions'][number];
type SentPost = NonNullable<CreateCallForApplicationsDto['targetPositions']>[number];

/** a post the call targets as the API serves it */
function savedPost(post: Pick<SavedPost, 'id' | 'position'> & Partial<SavedPost>): SavedPost {
  return {
    adaptsGuidelines: false,
    chamber: null,
    label: post.profiled ? `${post.position.label} (profilé)` : post.position.label,
    precision: null,
    precisionLabel: post.profiled
      ? `Précision du poste profilé de ${post.position.label.toLowerCase()}`
      : null,
    profiled: false,
    profiledPostId: null,
    title: post.position.label,
    ...post,
  };
}

/** a post as the form sends it: a new one has no id yet */
function sentPost(post: Pick<SentPost, 'position'> & Partial<SentPost>): SentPost {
  return {
    adaptsGuidelines: false,
    chamber: null,
    id: null,
    precision: null,
    profiled: false,
    profiledPostId: null,
    ...post,
  };
}

/** picks the post in the list left blank or else in a new one */
async function addPost(user: UserEvent, post: string) {
  const blank = () =>
    screen
      .queryAllByRole<HTMLSelectElement>('combobox', { name: 'Intitulé du poste' })
      .find(({ value }) => value === '');
  if (!blank()) await user.click(screen.getByRole('button', { name: 'Ajouter un poste' }));
  await user.selectOptions(blank() as HTMLSelectElement, post);
}

function postList(name: string): HTMLSelectElement {
  return within(screen.getByRole('group', { name })).getByRole('combobox', { name: 'Intitulé du poste' });
}

function profiledField(): HTMLInputElement {
  return screen.getByRole('combobox', { name: /^Intitulé du poste profilé/ });
}

const KNOWN_POST = {
  id: 'b3c4d5e6-f7a8-4b9c-8d0e-1f2a3b4c5d6e',
  lastCall: { publishedOn: { day: 1, month: 11, year: 2026 } },
  precision: 'chargé de mission auprès du SDER',
};

const OTHER_POST = {
  ...KNOWN_POST,
  id: 'c4d5e6f7-a8b9-4c0d-9e1f-2a3b4c5d6e7f',
  precision: 'chargé de mission auprès du SDER et du rapport',
};

function suggesting(...profiledPosts: (typeof KNOWN_POST)[]) {
  return {
    data: {
      ...FORM,
      targetPositions: FORM.targetPositions.map((option) =>
        option.label === 'Conseiller (profilé)' ? { ...option, profiledPosts } : option,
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
          publishedOn: null,
          targetJuridictions: [],
          targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'],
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

  it('gives back the type the call keeps once published while the modal was open, and saves the other fields with it', async () => {
    const typeKept = "Le type d'un appel publié ne peut plus être changé";
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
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
    } satisfies CallForApplications;
    const { onClose, reload } = renderModal(specific);
    const user = userEvent.setup();

    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), 'Postes vacants');
    await user.selectOptions(screen.getByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller');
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

  it('checks both heads of a specific call turned into a general one', async () => {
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

  it('opens a call for the Cour de cassation on its posts and saves a chamber president added', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetLabel: 'Premier président et Conseiller',
      targetPositions: [
        savedPost({ id: 'post-1', position: { id: 'FIRST_PRESIDENT', label: 'Premier président' } }),
        savedPost({ id: 'post-2', position: { id: 'COUNSELLOR', label: 'Conseiller' } }),
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();
    await screen.findByRole('group', { name: /^Postes cibles/ });
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications' });

    expect(postList('Premier président')).toHaveDisplayValue('Premier président');
    expect(postList('Conseiller')).toHaveDisplayValue('Conseiller');
    await addPost(user, 'Président de la chambre sociale');
    await user.click(
      screen.getByRole('button', { name: 'Retirer le poste de Président de la chambre sociale' }),
    );
    expect(save).toBeDisabled();
    await addPost(user, 'Président de la chambre sociale');
    await user.click(save);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [
            sentPost({ id: 'post-1', position: 'FIRST_PRESIDENT' }),
            sentPost({ chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' }),
            sentPost({ id: 'post-2', position: 'COUNSELLOR' }),
          ],
        }),
      }),
    );
  });

  it('changes the post of a list in place and drops the precision of a post no longer profiled', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'chargé de mission');
    await user.tab();
    await user.selectOptions(postList('Conseiller (profilé)'), 'Premier président');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(screen.getAllByRole('combobox', { name: 'Intitulé du poste' })).toHaveLength(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ targetPositions: [sentPost({ position: 'FIRST_PRESIDENT' })] }),
      }),
    );
  });

  it('greys in the other lists a post the call targets once but offers a profiled post again', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Président de la chambre sociale');
    await addPost(user, 'Conseiller (profilé)');
    await user.click(screen.getByRole('button', { name: 'Ajouter un poste' }));
    const blank = postList('le poste à choisir');

    expect(
      within(postList('Président de la chambre sociale')).getByRole('option', {
        name: 'Président de la chambre sociale',
      }),
    ).toBeEnabled();
    expect(within(blank).getByRole('option', { name: 'Président de la chambre sociale' })).toBeDisabled();
    expect(within(blank).getByRole('option', { name: 'Président de la chambre criminelle' })).toBeEnabled();
    expect(within(blank).getByRole('option', { name: 'Conseiller (profilé)' })).toBeEnabled();
  });

  it('numbers the posts of the same name and gives the focus to the button that adds one once a post is removed', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await addPost(user, 'Conseiller (profilé)');
    await user.click(screen.getByRole('button', { name: 'Retirer le poste de Conseiller (profilé) n° 1' }));

    expect(screen.getByRole('group', { name: 'Conseiller (profilé)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter un poste' })).toHaveFocus();
  });

  it('creates a specific call once a juridiction found by a search is picked', async () => {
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
        body: expect.objectContaining({ targetJuridictions: ['TJ  AUCH'], type: 'SPECIFIC' }),
      }),
    );
  });

  it('waits for a juridiction in each type checked before creating a specific call', async () => {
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

  it('opens a specific call on its juridictions and gives back those of a type checked again but saves none of a type unchecked', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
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
      expect.objectContaining({ body: expect.objectContaining({ targetJuridictions: ['TJ  AUCH'] }) }),
    );
  });

  it('adapts the guidelines for a juridiction picked and drops the adaptation of a juridiction unchecked', async () => {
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
        body: expect.objectContaining({
          guidelinesAdaptations: ['TJ  AUCH'],
          targetJuridictions: ['TJ  AUCH'],
        }),
      }),
    );
  });

  it('saves no adaptation for a juridiction of a type unchecked', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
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

  it('opens a call on the juridictions it adapts and saves one no longer adapted', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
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

  it('shows checked a juridiction removed from the referential since the call targeted it', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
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

  it('creates a call for the Cour de cassation on the posts added in the order of the form', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    const save = screen.getByRole('button', { name: "Créer l'appel à candidatures" });
    expect(save).toBeDisabled();
    await addPost(user, 'Conseiller');
    await addPost(user, 'Premier président');
    await user.click(save);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [sentPost({ position: 'FIRST_PRESIDENT' }), sentPost({ position: 'COUNSELLOR' })],
          type: 'CCASS',
        }),
      }),
    );
  });

  it('profiles a post added as such with the precision typed for a new post', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await addPost(user, 'Conseiller');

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
          targetPositions: [
            sentPost({ position: 'COUNSELLOR' }),
            sentPost({
              position: 'COUNSELLOR',
              precision: 'chargé de mission à la première présidence',
              profiled: true,
            }),
          ],
        }),
      }),
    );
  });

  it('picks again a profiled post another call added from the list that gives the date of its last call', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    expect(screen.getByText('Dernier appel : 1er novembre 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));

    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [
            sentPost({
              position: 'COUNSELLOR',
              precision: KNOWN_POST.precision,
              profiled: true,
              profiledPostId: KNOWN_POST.id,
            }),
          ],
        }),
      }),
    );
  });

  it('names the known post its precision names once the field is left whatever its case', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'Chargé de mission auprès du SDER');
    await user.tab();
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [
            sentPost({
              position: 'COUNSELLOR',
              precision: KNOWN_POST.precision,
              profiled: true,
              profiledPostId: KNOWN_POST.id,
            }),
          ],
        }),
      }),
    );
  });

  it('corrects the precision of a profiled post picked again and keeps its post', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Corriger l'intitulé/ }));
    await user.keyboard(' et du rapport{Enter}');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [
            sentPost({
              position: 'COUNSELLOR',
              precision: 'chargé de mission auprès du SDER et du rapport',
              profiled: true,
              profiledPostId: KNOWN_POST.id,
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
      KNOWN_POST.precision,
    ],
  ])('%s', async (_, clicked, precision) => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Corriger l'intitulé/ }));
    await user.keyboard(' et du rapport');
    for (const name of clicked) await user.click(screen.getByRole('button', { name }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [
            sentPost({ position: 'COUNSELLOR', precision, profiled: true, profiledPostId: KNOWN_POST.id }),
          ],
        }),
      }),
    );
  });

  it('keeps the field and its text once it is left without a choice', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'chef du SRI');
    await user.tab();

    expect(profiledField()).toHaveValue('chef du SRI');
    expect(screen.queryByText(/^L'appel vise un conseiller/)).toBeNull();
  });

  it('changes only the case of a new precision', async () => {
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'chef du sri{Enter}');
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));
    await user.keyboard('chef du SRI{Enter}');

    expect(screen.getByText(/^L'appel vise un conseiller/)).toHaveTextContent(
      "L'appel vise un conseiller chef du SRI.",
    );
  });

  it('withdraws a profiled post from the list and undoes it from the message under the field', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    const withdraw = vi
      .spyOn($api.callsForApplications, 'withdrawProfiledPost')
      .mockResolvedValue({} as never);
    const restore = vi.spyOn($api.callsForApplications, 'restoreProfiledPost').mockResolvedValue({} as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    const field = profiledField();
    await user.type(field, 'sder');
    await user.click(screen.getByRole('gridcell', { name: `Ne plus proposer "${KNOWN_POST.precision}"` }));
    const status = screen.getByRole('status');
    await waitFor(() =>
      expect(status).toHaveTextContent(`"${KNOWN_POST.precision}" n'est plus proposé aux prochains appels`),
    );
    await user.click(within(status).getByRole('button', { name: 'Annuler' }));

    await waitFor(() =>
      expect(status).toHaveTextContent(
        new RegExp(`^"${KNOWN_POST.precision}" est de nouveau proposé aux prochains appels$`),
      ),
    );
    expect(field).toHaveFocus();
    expect({
      restored: restore.mock.calls[0]?.[0].path,
      withdrawn: withdraw.mock.calls[0]?.[0].path,
    }).toEqual({ restored: { profiledPostId: KNOWN_POST.id }, withdrawn: { profiledPostId: KNOWN_POST.id } });
  });

  it('says the post a line picks and gives the focus to the link that picks another one', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));

    expect(screen.getByText(/^L'appel vise un conseiller/)).toHaveTextContent(
      "L'appel vise un conseiller chargé de mission auprès du SDER.",
    );
    expect(screen.getByRole('button', { name: /^Choisir un autre poste/ })).toHaveFocus();
  });

  it('picks another post from the field filled with the precision and selected', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));

    const field = profiledField();
    expect(field).toHaveValue(KNOWN_POST.precision);
    expect(field).toHaveFocus();
    await user.keyboard('chargé de mission à la première présidence{Enter}');
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [
            sentPost({
              position: 'COUNSELLOR',
              precision: 'chargé de mission à la première présidence',
              profiled: true,
              profiledPostId: null,
            }),
          ],
        }),
      }),
    );
  });

  it.each([
    ['names it the same', [KNOWN_POST]],
    [
      'names it otherwise',
      [{ ...KNOWN_POST, precision: 'chargé de mission auprès du service de documentation' }],
    ],
    ['no longer offers it', []],
  ])('keeps the post of a line left unchanged whose suggestion %s', async (_, profiledPosts) => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(...profiledPosts),
    );
    renderModal({
      ...SAVED,
      targetLabel: 'Conseiller (profilé)',
      targetPositions: [
        savedPost({
          id: 'post-1',
          position: { id: 'COUNSELLOR', label: 'Conseiller' },
          precision: KNOWN_POST.precision,
          profiled: true,
          profiledPostId: KNOWN_POST.id,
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

  it('gives back its post to a line once Escape cancels the choice of another one and keeps the modal open', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));

    // jsdom does not close a dialog on Escape: a key let through would close the modal in a browser
    expect(fireEvent.keyDown(profiledField(), { key: 'Escape' })).toBe(false);
    expect(screen.getByRole('button', { name: /^Corriger l'intitulé/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Choisir un autre poste/ })).toHaveFocus();
  });

  it('gives back its precision to a post once Escape cancels its correction and keeps the modal open', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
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

  it('keeps the text typed to pick another post once Escape closes the list', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));
    await user.keyboard('sder');
    expect(screen.getByRole('grid')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('grid')).toBeNull();
    expect(profiledField()).toHaveValue('sder');
  });

  it('keeps the post of a line that withdraws another one from the list while picking', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST, OTHER_POST),
    );
    vi.spyOn($api.callsForApplications, 'withdrawProfiledPost').mockResolvedValue({} as never);
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(
      screen.getAllByRole('gridcell', { name: /^chargé de mission auprès du SDER/ })[0] as HTMLElement,
    );
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));
    await user.keyboard(KNOWN_POST.precision);
    await user.click(screen.getByRole('gridcell', { name: `Ne plus proposer "${OTHER_POST.precision}"` }));
    await screen.findByText(`"${OTHER_POST.precision}" n'est plus proposé aux prochains appels`);
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [
            sentPost({
              position: 'COUNSELLOR',
              precision: KNOWN_POST.precision,
              profiled: true,
              profiledPostId: KNOWN_POST.id,
            }),
          ],
        }),
      }),
    );
  });

  it('reaches with the arrows every suggestion and the precision typed', async () => {
    const other = {
      ...KNOWN_POST,
      id: 'c4d5e6f7-a8b9-4c0d-9e1f-2a3b4c5d6e7f',
      precision: 'chargé de mission auprès du SRI',
    };
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST, other),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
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

  it('drops the post of a line whose field is left empty', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await user.click(screen.getByRole('button', { name: /^Choisir un autre poste/ }));
    await user.clear(profiledField());
    await user.tab();
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [sentPost({ position: 'COUNSELLOR', profiled: true, profiledPostId: null })],
        }),
      }),
    );
  });

  it('keeps the post of a line whose document prints the precision once its field is emptied', async () => {
    renderModal({
      ...SAVED,
      documentMetadataRequired: true,
      targetLabel: 'Conseiller (profilé)',
      targetPositions: [
        savedPost({
          id: 'post-1',
          position: { id: 'COUNSELLOR', label: 'Conseiller' },
          precision: KNOWN_POST.precision,
          profiled: true,
          profiledPostId: KNOWN_POST.id,
        }),
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /^Choisir un autre poste/ }));
    await user.clear(profiledField());
    await user.keyboard('{Enter}');

    expect(screen.getByText(/^L'appel vise un conseiller/)).toHaveTextContent(KNOWN_POST.precision);
  });

  it('leaves out of the list of a line the profiled post another line of the call picks', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue(
      suggesting(KNOWN_POST),
    );
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');
    await user.click(screen.getByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }));
    await addPost(user, 'Conseiller (profilé)');
    await user.type(profiledField(), 'sder');

    expect(
      screen.queryByRole('gridcell', { name: /^chargé de mission auprès du SDER/ }),
    ).not.toBeInTheDocument();
  });

  it('adapts the guidelines for a post and drops a post removed', async () => {
    const create = vi
      .spyOn($api.callsForApplications, 'createCallForApplications')
      .mockResolvedValue({ data: { id: 'call-1' } } as never);
    renderModal();
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByRole('combobox', { name: /Type d'appel/ }), 'CCASS');
    for (const post of ['Premier président', 'Conseiller', 'Auditeur 1er grade']) await addPost(user, post);
    for (const post of ['Conseiller', 'Auditeur 1er grade'])
      await user.click(screen.getByRole('button', { name: adaptationOf(post) }));
    await user.click(screen.getByRole('button', { name: 'Retirer le poste d’Auditeur 1er grade' }));
    await user.click(screen.getByRole('button', { name: "Créer l'appel à candidatures" }));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          targetPositions: [
            sentPost({ position: 'FIRST_PRESIDENT' }),
            sentPost({ adaptsGuidelines: true, position: 'COUNSELLOR' }),
          ],
        }),
      }),
    );
  });

  it('opens a call on a post it adapts the guidelines for and saves it no longer adapted', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    renderModal({
      ...SAVED,
      targetLabel: 'Conseiller',
      targetPositions: [
        savedPost({
          adaptsGuidelines: true,
          id: 'post-1',
          position: { id: 'COUNSELLOR', label: 'Conseiller' },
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
          targetPositions: [sentPost({ id: 'post-1', position: 'COUNSELLOR' })],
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
        targetPositions: [
          savedPost({ id: 'post-1', position: { id: 'COUNSELLOR', label: 'Conseiller' }, profiled: true }),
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
