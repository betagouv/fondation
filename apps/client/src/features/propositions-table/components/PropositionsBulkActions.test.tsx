import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PropositionsTableContext } from '../context/propositions-table.context';
import { ObservationsModalProvider } from '@/features/observations/context/ObservationsModalProvider';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { ValidationError } from '@/utils/validation-error';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { PropositionsBulkActions } from './PropositionsBulkActions';

const affectRapporteurs = vi.fn();
const createObservations = vi.fn();
let createObservationsError: Error | null = null;
const defineIssue = vi.fn();
const observedPropositions = vi.fn();
let observedPropositionsStatus: 'error' | 'pending' | 'success' = 'success';
const refetchObservedPropositions = vi.fn();
const updateMembresDeportes = vi.fn();
const updatePriorities = vi.fn();

vi.mock('@queries/membres.queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useMembreListQuery: () => ({
    data: {
      items: [
        { firstName: 'Camille', id: 'membre-1', lastName: 'COMMUN' },
        { firstName: 'Sophie', id: 'membre-2', lastName: 'PARQUET' },
      ],
    },
  }),
}));

vi.mock('@queries/observations.queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useCreateObservationMutation: () => ({ error: null, mutate: vi.fn(), reset: vi.fn() }),
  useCreateObservationsMutation: () => ({
    error: createObservationsError,
    mutate: createObservations,
    reset: vi.fn(),
  }),
  useDeleteObservationMutation: () => ({ mutate: vi.fn() }),
  useObservationsQuery: () => ({ data: undefined }),
  useObservedPropositionsQuery: (props: { magistratId?: string; sessionId: string }) => {
    const status = props.magistratId ? observedPropositionsStatus : 'pending';
    return {
      data: status === 'success' ? observedPropositions(props) : undefined,
      error: status === 'error' ? new Error('observed propositions') : null,
      isError: status === 'error',
      isFetching: false,
      isSuccess: status === 'success',
      refetch: refetchObservedPropositions,
    };
  },
  useUpdateObservationMutation: () => ({ error: null, mutate: vi.fn(), reset: vi.fn() }),
  useListObservationsAttachments: () => ({
    data: { items: [{ fileId: 'file-a', name: 'pv.pdf', observationId: 'other-observation' }] },
  }),
  useSearchMagistratsQuery: () => ({
    data: [
      {
        currentPoste: null,
        firstName: 'Léa',
        grade: null,
        gradeAndJuridiction: null,
        id: 'magistrat-1',
        lastName: 'Martin',
        name: 'MARTIN Léa',
        status: 'ACTIVE',
        usedName: null,
      },
    ],
    isError: false,
    isLoading: false,
  }),
}));

vi.mock('@queries/nomination-sessions.queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAffectPropositionsRapporteursMutation: () => ({ isPending: false, mutate: affectRapporteurs }),
  useDefineIssuePropositionsMutation: () => ({ isPending: false, mutate: defineIssue }),
  useUpdatePropositionsMembresDeportesMutation: () => ({
    isPending: false,
    mutate: updateMembresDeportes,
  }),
  useUpdatePropositionsPrioritiesMutation: () => ({ isPending: false, mutate: updatePriorities }),
}));

const ISSUES = [
  { commentRequired: false, label: 'Avis favorable', value: 'AVIS_CONFORME_OU_FAVORABLE' as const },
  { commentRequired: true, label: 'Avis défavorable', value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' as const },
];

const CAMILLE = { firstName: 'Camille', id: 'membre-1', lastName: 'COMMUN' };
const SOPHIE = { firstName: 'Sophie', id: 'membre-2', lastName: 'PARQUET' };

function proposition(props: {
  canUpdate?: boolean;
  id: string;
  issue?: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE';
  magistratExcludingIds?: readonly string[];
  membresDeportes?: SessionProposition['membresDeportes'];
  nomMagistrat: string;
  nonAffectableMembreIds?: readonly string[];
  nonDeportableMembreIds?: readonly string[];
  numeroDeProposition?: number | null;
  priorities?: readonly string[];
  rapporteurs?: readonly { id: string }[];
}): SessionProposition {
  return {
    canUpdate: props.canUpdate ?? true,
    content: {
      issue: props.issue ? { comment: null, value: props.issue } : null,
      juridictions: { current: null, targeted: null },
      nomMagistrat: props.nomMagistrat,
      numeroDeProposition: props.numeroDeProposition === undefined ? 1 : props.numeroDeProposition,
      posteCible: 'Substitut du procureur près le TJ de Lyon',
    },
    id: props.id,
    nonAffectableMembres: [
      ...(props.nonAffectableMembreIds ?? []).map((id) => ({ id, reason: 'DEPORTE' })),
      ...(props.magistratExcludingIds ?? []).map((id) => ({ id, reason: 'EXCLUDED_MAGISTRAT' })),
    ],
    nonDeportableMembres: (props.nonDeportableMembreIds ?? []).map((id) => ({ id, reason: 'RAPPORTEUR' })),
    priorities: props.priorities ?? [],
    excludedJuridictionConflicts: [],
    membresDeportes: props.membresDeportes ?? [],
    rapporteurs: props.rapporteurs ?? [],
  } as unknown as SessionProposition;
}

function actions(
  selectedPropositions: readonly SessionProposition[],
  onClose: () => void = vi.fn(),
  onDeselect: (propositionIds: readonly string[]) => void = vi.fn(),
) {
  return (
    <IntlProvider defaultLocale="fr" locale="fr">
      <ToastProvider>
        <ConfirmModalProvider>
          <PropositionsTableContext
            value={{ canManage: true, formation: 'PARQUET', issues: ISSUES, sessionId: 'session-1' }}
          >
            <ObservationsModalProvider>
              <PropositionsBulkActions
                onClose={onClose}
                onDeselect={onDeselect}
                selectedPropositions={selectedPropositions}
              />
            </ObservationsModalProvider>
          </PropositionsTableContext>
        </ConfirmModalProvider>
      </ToastProvider>
    </IntlProvider>
  );
}

function renderActions(
  selectedPropositions: readonly SessionProposition[],
  onClose?: () => void,
  onDeselect?: (propositionIds: readonly string[]) => void,
) {
  return render(actions(selectedPropositions, onClose, onDeselect));
}

const openDropdown = (name: RegExp) => userEvent.click(screen.getByRole('button', { name }));
const chooseOption = (name: string) => userEvent.click(screen.getByRole('option', { name }));

describe('PropositionsBulkActions', () => {
  beforeEach(() => {
    affectRapporteurs.mockReset();
    defineIssue.mockReset();
    updateMembresDeportes.mockReset();
    updatePriorities.mockReset();
  });

  it('should show the membres déportés shared by every selected proposition', () => {
    renderActions([
      proposition({ id: 'proposition-1', membresDeportes: [SOPHIE], nomMagistrat: 'BOURDIEU Pierre' }),
      proposition({ id: 'proposition-2', membresDeportes: [SOPHIE], nomMagistrat: 'HARENDT Anna' }),
    ]);

    expect(screen.getByRole('button', { name: 'Retirer Sophie PARQUET' })).toBeVisible();
  });

  it('should complete the membres déportés of each proposition instead of replacing them', async () => {
    renderActions([
      proposition({ id: 'proposition-1', membresDeportes: [SOPHIE], nomMagistrat: 'BOURDIEU Pierre' }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Membres déportés/);
    await chooseOption('Camille COMMUN');

    expect(updateMembresDeportes).toHaveBeenCalledWith(
      {
        items: [
          { membreIds: ['membre-2', 'membre-1'], propositionId: 'proposition-1' },
          { membreIds: ['membre-1'], propositionId: 'proposition-2' },
        ],
      },
      expect.anything(),
    );
  });

  it('should withdraw a membre déporté only from the propositions that carried them', async () => {
    renderActions([
      proposition({ id: 'proposition-1', membresDeportes: [CAMILLE], nomMagistrat: 'BOURDIEU Pierre' }),
      proposition({ id: 'proposition-2', membresDeportes: [SOPHIE], nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Membres déportés/);
    await chooseOption('Camille COMMUN');
    await chooseOption('Camille COMMUN');

    expect(updateMembresDeportes).toHaveBeenLastCalledWith(
      {
        items: [
          { membreIds: [], propositionId: 'proposition-1' },
          { membreIds: ['membre-2'], propositionId: 'proposition-2' },
        ],
      },
      expect.anything(),
    );
  });

  it('should record the déport of a rapporteur only on the propositions they do not report', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        nonDeportableMembreIds: [CAMILLE.id],
      }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Membres déportés/);
    await chooseOption('Camille COMMUN');

    const dialog = screen.getByRole('dialog', { name: 'Déport impossible sur certaines propositions' });
    expect(within(dialog).getByText('Ce membre est rapporteur des propositions suivantes :')).toBeVisible();
    expect(within(dialog).getByRole('listitem')).toHaveTextContent('Camille COMMUN : n° 1');
    expect(
      within(dialog).getByText(
        "Retirez-le d'abord de l'affectation, puis publiez-la s'il est rapporteur dans la version publiée.",
      ),
    ).toBeVisible();
    expect(within(dialog).getByText('Le déport sera enregistré sur les autres propositions.')).toBeVisible();
    expect(updateMembresDeportes).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Déporter' }));

    expect(updateMembresDeportes).toHaveBeenCalledWith(
      {
        items: [
          { membreIds: [], propositionId: 'proposition-1' },
          { membreIds: ['membre-1'], propositionId: 'proposition-2' },
        ],
      },
      expect.anything(),
    );
  });

  it('should list each membre with the number of the propositions or else their magistrat', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        nonDeportableMembreIds: [CAMILLE.id],
        numeroDeProposition: 12,
      }),
      proposition({
        id: 'proposition-2',
        nomMagistrat: 'HARENDT Anna',
        nonDeportableMembreIds: [CAMILLE.id],
        numeroDeProposition: null,
      }),
    ]);

    await openDropdown(/Membres déportés/);
    await chooseOption('Camille COMMUN');

    expect(within(screen.getByRole('dialog')).getByRole('listitem')).toHaveTextContent(
      'Camille COMMUN : n° 12 et HARENDT Anna (Substitut du procureur près le TJ de Lyon)',
    );
  });

  it('should only close when the membre reports every selected proposition', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        nonDeportableMembreIds: [CAMILLE.id],
      }),
      proposition({
        id: 'proposition-2',
        nomMagistrat: 'HARENDT Anna',
        nonDeportableMembreIds: [CAMILLE.id],
      }),
    ]);

    await openDropdown(/Membres déportés/);
    await chooseOption('Camille COMMUN');

    const dialog = screen.getByRole('dialog', { name: 'Déport impossible' });
    expect(dialog).not.toHaveTextContent('autres propositions');
    expect(within(dialog).queryByRole('button', { name: 'Déporter' })).toBeNull();

    const [close] = within(dialog).getAllByRole('button', { name: 'Fermer' }).reverse();
    await userEvent.click(close!);

    expect(updateMembresDeportes).not.toHaveBeenCalled();
  });

  it('should record no déport when the secretariat cancels', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        nonDeportableMembreIds: [CAMILLE.id],
      }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Membres déportés/);
    await chooseOption('Camille COMMUN');
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(updateMembresDeportes).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Retirer Camille COMMUN' })).toBeNull();
  });

  it('should withdraw the déport of a rapporteur without asking', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        membresDeportes: [CAMILLE],
        nomMagistrat: 'BOURDIEU Pierre',
        rapporteurs: [CAMILLE],
      }),
      proposition({ id: 'proposition-2', membresDeportes: [CAMILLE], nomMagistrat: 'HARENDT Anna' }),
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Retirer Camille COMMUN' }));

    expect(screen.queryByRole('dialog', { name: /Déport impossible/ })).toBeNull();
    expect(updateMembresDeportes).toHaveBeenCalledWith(
      {
        items: [
          { membreIds: [], propositionId: 'proposition-1' },
          { membreIds: [], propositionId: 'proposition-2' },
        ],
      },
      expect.anything(),
    );
  });

  it('should leave out the déport when the API keeps it from one of the selected propositions', () => {
    renderActions([
      proposition({ id: 'proposition-1', nomMagistrat: 'BOURDIEU Pierre' }),
      proposition({ canUpdate: false, id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    expect(screen.queryByRole('button', { name: /Membres déportés/ })).toBeNull();
  });

  it('should show the rapporteurs, the priorities and the issue shared by every selected proposition', () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        issue: 'AVIS_CONFORME_OU_FAVORABLE',
        nomMagistrat: 'BOURDIEU Pierre',
        priorities: ['ETOILE'],
        rapporteurs: [{ id: 'membre-1' }],
      }),
      proposition({
        id: 'proposition-2',
        issue: 'AVIS_CONFORME_OU_FAVORABLE',
        nomMagistrat: 'HARENDT Anna',
        priorities: ['ETOILE'],
        rapporteurs: [{ id: 'membre-1' }],
      }),
    ]);

    expect(screen.getByRole('button', { name: 'Retirer Camille COMMUN' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Retirer Étoilé' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Choisir une issue FAVORABLE' })).toBeVisible();
  });

  it('should show nothing when the selected propositions carry different values', () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        issue: 'AVIS_CONFORME_OU_FAVORABLE',
        nomMagistrat: 'BOURDIEU Pierre',
        priorities: ['ETOILE'],
        rapporteurs: [{ id: 'membre-1' }],
      }),
      proposition({
        id: 'proposition-2',
        nomMagistrat: 'HARENDT Anna',
        priorities: ['ETOILE', 'OUTRE_MER'],
        rapporteurs: [{ id: 'membre-1' }, { id: 'membre-2' }],
      }),
    ]);

    expect(screen.queryByRole('button', { name: 'Retirer Camille COMMUN' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retirer Étoilé' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Choisir une issue Sélectionner' })).toBeVisible();
  });

  it('should withdraw a shared priority from every selected proposition', async () => {
    renderActions([
      proposition({ id: 'proposition-1', nomMagistrat: 'BOURDIEU Pierre', priorities: ['ETOILE'] }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna', priorities: ['ETOILE'] }),
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Retirer Étoilé' }));

    expect(updatePriorities).toHaveBeenCalledWith(
      {
        items: [
          { priorities: [], propositionId: 'proposition-1' },
          { priorities: [], propositionId: 'proposition-2' },
        ],
        sessionId: 'session-1',
      },
      expect.anything(),
    );
  });

  it('should complete the rapporteurs already affected instead of replacing them', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        rapporteurs: [{ id: 'membre-2' }],
      }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Camille COMMUN');

    expect(affectRapporteurs).toHaveBeenCalledWith(
      {
        affectations: [
          { propositionId: 'proposition-1', rapporteurIds: ['membre-2', 'membre-1'] },
          { propositionId: 'proposition-2', rapporteurIds: ['membre-1'] },
        ],
        sessionId: 'session-1',
      },
      expect.anything(),
    );
  });

  it('should withdraw a rapporteur only from the propositions that carried it', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        rapporteurs: [{ id: 'membre-1' }],
      }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna', rapporteurs: [{ id: 'membre-2' }] }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Camille COMMUN');
    await chooseOption('Camille COMMUN');

    expect(affectRapporteurs).toHaveBeenLastCalledWith(
      { affectations: [{ propositionId: 'proposition-1', rapporteurIds: [] }], sessionId: 'session-1' },
      expect.anything(),
    );
  });

  it('should affect a membre déporté only on the propositions without their déport', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        membresDeportes: [CAMILLE],
        nomMagistrat: 'BOURDIEU Pierre',
        nonAffectableMembreIds: [CAMILLE.id],
      }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Camille COMMUN');

    const dialog = screen.getByRole('dialog', { name: 'Affectation impossible sur certaines propositions' });
    expect(within(dialog).getByText('Ce membre est déporté des propositions suivantes :')).toBeVisible();
    expect(within(dialog).getByRole('listitem')).toHaveTextContent('Camille COMMUN : n° 1');
    expect(within(dialog).getByText("Retirez d'abord son déport.")).toBeVisible();
    expect(
      within(dialog).getByText("L'affectation sera enregistrée sur les autres propositions."),
    ).toBeVisible();
    expect(affectRapporteurs).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Affecter' }));

    expect(affectRapporteurs).toHaveBeenCalledWith(
      {
        affectations: [{ propositionId: 'proposition-2', rapporteurIds: ['membre-1'] }],
        sessionId: 'session-1',
      },
      expect.anything(),
    );
  });

  it('should stack the déports and the exclusions and say once that the rest is saved', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        nonAffectableMembreIds: [CAMILLE.id],
        numeroDeProposition: 12,
      }),
      proposition({
        id: 'proposition-2',
        magistratExcludingIds: [CAMILLE.id],
        nomMagistrat: 'HARENDT Anna',
        numeroDeProposition: 15,
      }),
      proposition({ id: 'proposition-3', nomMagistrat: 'WEIL Simone' }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Camille COMMUN');

    const dialog = screen.getByRole('dialog', { name: 'Affectation impossible sur certaines propositions' });
    expect(
      within(dialog)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Camille COMMUN : n° 12', 'Camille COMMUN : n° 15']);
    expect(within(dialog).getAllByText(/sera enregistrée sur les autres propositions/)).toHaveLength(1);
  });

  it('should only close when the membre is déporté on every selected proposition', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        nonAffectableMembreIds: [CAMILLE.id],
      }),
      proposition({
        id: 'proposition-2',
        nomMagistrat: 'HARENDT Anna',
        nonAffectableMembreIds: [CAMILLE.id],
      }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Camille COMMUN');

    const dialog = screen.getByRole('dialog', { name: 'Affectation impossible' });
    expect(dialog).not.toHaveTextContent('autres propositions');
    expect(within(dialog).queryByRole('button', { name: 'Affecter' })).toBeNull();

    const [close] = within(dialog).getAllByRole('button', { name: 'Fermer' }).reverse();
    await userEvent.click(close!);

    expect(affectRapporteurs).not.toHaveBeenCalled();
  });

  it('should list the propositions whose proposed magistrat the membre excluded, by number', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        magistratExcludingIds: [CAMILLE.id],
        nomMagistrat: 'BOURDIEU Pierre',
        numeroDeProposition: 12,
      }),
      proposition({
        id: 'proposition-2',
        magistratExcludingIds: [CAMILLE.id],
        nomMagistrat: 'HARENDT Anna',
        numeroDeProposition: 15,
      }),
      proposition({ id: 'proposition-3', nomMagistrat: 'WEIL Simone', numeroDeProposition: 18 }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Camille COMMUN');

    const dialog = screen.getByRole('dialog', { name: 'Affectation impossible sur certaines propositions' });
    expect(
      within(dialog).getByText(
        'Le magistrat proposé est exclu pour ce membre, qui ne peut pas être affecté aux propositions suivantes :',
      ),
    ).toBeVisible();
    expect(within(dialog).getByRole('listitem')).toHaveTextContent('Camille COMMUN : n° 12 et n° 15');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Affecter' }));

    expect(affectRapporteurs).toHaveBeenCalledWith(
      {
        affectations: [{ propositionId: 'proposition-3', rapporteurIds: ['membre-1'] }],
        sessionId: 'session-1',
      },
      expect.anything(),
    );
  });

  it('should affect nobody when the secretariat cancels', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        nonAffectableMembreIds: [CAMILLE.id],
      }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Camille COMMUN');
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(affectRapporteurs).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Retirer Camille COMMUN' })).toBeNull();
  });

  it('should empty the rapporteurs of every selected proposition', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        priorities: ['ETOILE'],
        rapporteurs: [{ id: 'membre-1' }],
      }),
      proposition({
        id: 'proposition-2',
        nomMagistrat: 'HARENDT Anna',
        rapporteurs: [{ id: 'membre-1' }, { id: 'membre-2' }],
      }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Aucun');

    expect(affectRapporteurs).toHaveBeenCalledWith(
      {
        affectations: [
          { propositionId: 'proposition-1', rapporteurIds: [] },
          { propositionId: 'proposition-2', rapporteurIds: [] },
        ],
        sessionId: 'session-1',
      },
      expect.anything(),
    );
  });

  it('should complete the priorities without touching the affectation', async () => {
    renderActions([
      proposition({
        id: 'proposition-1',
        nomMagistrat: 'BOURDIEU Pierre',
        priorities: ['ETOILE'],
        rapporteurs: [{ id: 'membre-1' }],
      }),
    ]);

    await openDropdown(/Définir une priorité/);
    await chooseOption('Outre-mer');

    expect(updatePriorities).toHaveBeenCalledWith(
      {
        items: [{ priorities: ['ETOILE', 'OUTRE_MER'], propositionId: 'proposition-1' }],
        sessionId: 'session-1',
      },
      expect.anything(),
    );
    expect(affectRapporteurs).not.toHaveBeenCalled();
  });

  it('should apply an issue that needs no comment right away', async () => {
    renderActions([proposition({ id: 'proposition-1', nomMagistrat: 'BOURDIEU Pierre' })]);

    await openDropdown(/Choisir une issue/);
    await chooseOption('FAVORABLE');

    expect(defineIssue).toHaveBeenCalledWith(
      { issue: 'AVIS_CONFORME_OU_FAVORABLE', items: [{ comment: null, propositionId: 'proposition-1' }] },
      expect.anything(),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('should ask for the comments before applying an issue that requires one', async () => {
    renderActions([
      proposition({ id: 'proposition-1', nomMagistrat: 'BOURDIEU Pierre' }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Choisir une issue/);
    await chooseOption('DÉFAVORABLE');

    expect(defineIssue).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: /BOURDIEU Pierre/ })).toBeVisible();
    expect(screen.getByRole('textbox', { name: /HARENDT Anna/ })).toBeVisible();
  });

  it('should send one comment per proposition once they are filled', async () => {
    renderActions([
      proposition({ id: 'proposition-1', nomMagistrat: 'BOURDIEU Pierre' }),
      proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
    ]);

    await openDropdown(/Choisir une issue/);
    await chooseOption('DÉFAVORABLE');

    await userEvent.type(screen.getByRole('textbox', { name: /BOURDIEU Pierre/ }), 'Motif Bourdieu');
    await userEvent.type(screen.getByRole('textbox', { name: /HARENDT Anna/ }), 'Motif Harendt');
    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }));

    expect(defineIssue).toHaveBeenCalledWith(
      {
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
        items: [
          { comment: 'Motif Bourdieu', propositionId: 'proposition-1' },
          { comment: 'Motif Harendt', propositionId: 'proposition-2' },
        ],
      },
      expect.anything(),
    );
  });

  it('should empty the dropdowns when the selection is dropped', async () => {
    const { rerender } = renderActions([
      proposition({ id: 'proposition-1', nomMagistrat: 'BOURDIEU Pierre' }),
    ]);

    await openDropdown(/Affecter un rapporteur/);
    await chooseOption('Camille COMMUN');
    expect(screen.getByRole('button', { name: 'Retirer Camille COMMUN' })).toBeVisible();

    rerender(actions([]));

    expect(screen.queryByRole('button', { name: 'Retirer Camille COMMUN' })).toBeNull();
  });

  it('should ignore an action taken without any selected proposition', async () => {
    renderActions([]);

    await openDropdown(/Choisir une issue/);
    await chooseOption('FAVORABLE');

    expect(defineIssue).not.toHaveBeenCalled();
  });
});

describe('PropositionsBulkActions observation', () => {
  const selection = [
    proposition({ id: 'proposition-1', nomMagistrat: 'BOURDIEU Pierre' }),
    proposition({ id: 'proposition-2', nomMagistrat: 'HARENDT Anna' }),
  ];

  beforeEach(() => {
    createObservations.mockReset();
    createObservationsError = null;
    observedPropositions.mockReset();
    observedPropositions.mockReturnValue({ items: [] });
    observedPropositionsStatus = 'success';
    refetchObservedPropositions.mockReset();
  });

  const addObservation = () =>
    userEvent.click(screen.getByRole('button', { name: 'Ajouter une observation' }));
  const observationDialog = () => screen.getByRole('dialog', { name: 'Nouvelle observation' });
  const chooseObservant = async (user: UserEvent) => {
    await user.type(within(observationDialog()).getByRole('combobox'), 'mar');
    await user.click(await within(observationDialog()).findByRole('option'));
  };

  it('should open a new observation naming the proposed magistrat of each selected proposition', async () => {
    renderActions(selection);

    await addObservation();

    const dialog = observationDialog();
    expect(
      within(dialog).getByText('Cette observation sera ajoutée aux 2 propositions suivantes :'),
    ).toBeVisible();
    expect(within(dialog).getByText('BOURDIEU Pierre')).toBeVisible();
    expect(within(dialog).getByText('HARENDT Anna')).toBeVisible();
  });

  it('should add the observation to every selected proposition and keep the selection', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    createObservations.mockImplementation((_mutation, options) => options.onSuccess());
    renderActions(selection, onClose);

    await addObservation();
    const dialog = observationDialog();
    await user.type(within(dialog).getByRole('combobox'), 'mar');
    await user.click(await within(dialog).findByRole('option'));
    await user.type(within(dialog).getByLabelText(/Date de réception/), '2026-01-02');
    await user.type(within(dialog).getByLabelText(/Historique observant/), 'Ancien chef de juridiction');
    const courrier = new File(['courrier'], 'courrier.pdf', { type: 'application/pdf' });
    await user.upload(dialog.querySelector<HTMLInputElement>('input[type="file"]')!, courrier);
    await user.click(within(dialog).getByRole('button', { name: /pv\.pdf/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Créer' }));

    expect(createObservations).toHaveBeenCalledWith(
      {
        dateReception: '2026-01-02',
        description: 'Ancien chef de juridiction',
        files: [courrier],
        linkedObservationsAttachments: [{ fileId: 'file-a', observationId: 'other-observation' }],
        magistratId: 'magistrat-1',
        propositionIds: ['proposition-1', 'proposition-2'],
        sessionId: 'session-1',
      },
      expect.anything(),
    );
    await waitFor(() => expect(dialog).not.toHaveAttribute('open'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('should name the propositions the observant already observed and leave them out', async () => {
    const user = userEvent.setup();
    observedPropositions.mockReturnValue({
      items: [
        { id: 'proposition-1', number: 12 },
        { id: 'proposition-3', number: null },
        { id: 'not-selected', number: 14 },
      ],
    });
    renderActions([...selection, proposition({ id: 'proposition-3', nomMagistrat: 'WEIL Simone' })]);

    await addObservation();
    await chooseObservant(user);
    await user.type(within(observationDialog()).getByLabelText(/Date de réception/), '2026-01-02');
    await user.click(within(observationDialog()).getByRole('button', { name: 'Créer' }));

    expect(observedPropositions).toHaveBeenCalledWith({
      magistratId: 'magistrat-1',
      sessionId: 'session-1',
    });
    const status = within(observationDialog()).getByRole('status');
    expect(
      within(status).getByText('Ce magistrat a déjà une observation sur les propositions suivantes :'),
    ).toBeVisible();
    // a proposition without a number goes by its proposed magistrat
    expect(
      within(status)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual(['n° 12', 'WEIL Simone']);
    expect(within(status).getByText("L'observation sera ajoutée à l'autre.")).toBeVisible();
    expect(
      within(observationDialog()).getByText('Cette observation sera ajoutée à la proposition suivante :'),
    ).toBeVisible();
    expect(createObservations).toHaveBeenCalledWith(
      expect.objectContaining({ propositionIds: ['proposition-2'] }),
      expect.anything(),
    );
  });

  it('should keep « Créer » disabled when the observant already observed every selected proposition', async () => {
    const user = userEvent.setup();
    observedPropositions.mockReturnValue({
      items: [
        { id: 'proposition-1', number: 12 },
        { id: 'proposition-2', number: 14 },
      ],
    });
    renderActions(selection);

    await addObservation();
    await chooseObservant(user);
    await user.type(within(observationDialog()).getByLabelText(/Date de réception/), '2026-01-02');

    expect(within(observationDialog()).getByRole('status')).toHaveTextContent(
      'Ce magistrat a déjà une observation sur toutes les propositions sélectionnées.',
    );
    expect(within(observationDialog()).getByRole('button', { name: 'Créer' })).toBeDisabled();
  });

  it('should keep « Créer » disabled until the propositions already observed are known', async () => {
    const user = userEvent.setup();
    observedPropositionsStatus = 'pending';
    renderActions(selection);

    await addObservation();
    await chooseObservant(user);
    await user.type(within(observationDialog()).getByLabelText(/Date de réception/), '2026-01-02');

    expect(within(observationDialog()).getByRole('button', { name: 'Créer' })).toBeDisabled();
  });

  it('should say why « Créer » stays disabled when the propositions already observed fail to load', async () => {
    const user = userEvent.setup();
    observedPropositionsStatus = 'error';
    renderActions(selection);

    await addObservation();
    await chooseObservant(user);
    await user.type(within(observationDialog()).getByLabelText(/Date de réception/), '2026-01-02');

    expect(within(observationDialog()).getByRole('status')).toHaveTextContent(
      'Impossible de vérifier les propositions déjà observées par ce magistrat.',
    );
    expect(within(observationDialog()).getByRole('button', { name: 'Créer' })).toBeDisabled();

    await user.click(within(observationDialog()).getByRole('button', { name: 'Réessayer' }));
    expect(refetchObservedPropositions).toHaveBeenCalled();
  });

  it('should point to the list of the propositions already observed when one got observed meanwhile', async () => {
    createObservationsError = new ValidationError(
      'Une observation de ce magistrat existe déjà pour ce dossier',
      409,
    );
    renderActions(selection);

    await addObservation();

    expect(within(observationDialog()).getByRole('alert')).toHaveTextContent(
      "Ce magistrat a reçu entre-temps une observation sur l'une des propositions : aucune observation n'a été créée. Cette proposition est indiquée sous le champ « Magistrat observant ».",
    );
  });

  it('should take the frozen propositions out of the selection', async () => {
    const onDeselect = vi.fn();
    renderActions(
      [...selection, proposition({ canUpdate: false, id: 'proposition-3', nomMagistrat: 'WEIL Simone' })],
      undefined,
      onDeselect,
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Retirer les propositions figées de la sélection' }),
    );

    expect(onDeselect).toHaveBeenCalledWith(['proposition-3']);
  });

  it('should warn before dropping what was typed', async () => {
    const user = userEvent.setup();
    renderActions(selection);

    await addObservation();
    await user.type(within(observationDialog()).getByLabelText(/Date de réception/), '2026-01-02');
    await user.click(within(observationDialog()).getByRole('button', { name: 'Annuler' }));

    expect(screen.getByRole('dialog', { name: 'Abandonner la saisie' })).toBeVisible();
  });
});
