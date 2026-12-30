import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { PropositionsTableProvider } from '@/features/propositions-table/context/PropositionsTableProvider';
import { frFormat } from '@/i18n/formats';
import { FormationEnum } from '@/shared/enums/formation.enum';
import { PrioriteEnum } from '@/shared/enums/priorite.enum';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';
import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';
import { getGdsRapportPath, ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundPriorFollowUpsDto, FoundPropositionMembresRapportDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';
import { membreKeys, type ListMembresOptions } from '@queries/membres.queries';
import type { SessionProposition } from '@queries/nomination-sessions.queries';
import { observationKeys } from '@queries/observations.queries';
import { rapportKeys } from '@queries/rapports.queries';

import { Header } from './Header';

const SESSION_ID = 'session-1';
const CURRENT_USER_ID = 'current-user';

const CURRENT_USER = { firstName: 'Jean', id: CURRENT_USER_ID, lastName: 'Petit' };
const OTHER_RAPPORTEUR = { firstName: 'Marie', id: 'rapporteur-1', lastName: 'Lefevre' };
const LYON = { id: 'CA  LYON', label: "Cour d'appel de Lyon" };
const RENNES = { id: 'CA  RENNES', label: "Cour d'appel de Rennes" };

function renderHeader(options: {
  canManage?: boolean;
  isSg?: boolean;
  myRapport?: FoundPropositionMembresRapportDto['rapport'];
  /** `fetched` leaves the follow-ups to the API, mocked by the test */
  priorFollowUps?: FoundPriorFollowUpsDto['followUps'] | 'fetched';
  proposition: SessionProposition;
}) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  const membreListOptions: ListMembresOptions = {
    formations: ['COMMUN', FormationEnum.SIEGE],
    pagination: { pageIndex: 0, pageSize: 100 },
  };
  client.setQueryData(authKeys.introspectSession(), { ...CURRENT_USER, gender: 'FEMALE' });
  const membres = {
    items: [
      { ...CURRENT_USER, excludedJuridictions: [], status: 'ACTIVE' },
      { ...OTHER_RAPPORTEUR, excludedJuridictions: [], status: 'ACTIVE' },
    ],
  };
  client.setQueryData(membreKeys.listMembres(membreListOptions), membres);
  client.setQueryData(
    rapportKeys.myRapport({ propositionId: options.proposition.id }),
    options.myRapport ?? null,
  );
  if (options.priorFollowUps !== 'fetched') {
    client.setQueryData(
      observationKeys.priorFollowUps({ propositionId: options.proposition.id, sessionId: SESSION_ID }),
      options.priorFollowUps ?? [],
    );
  }

  return render(
    <MemoryRouter
      initialEntries={[
        options.isSg === false ? ROUTE_PATHS.TRANSPARENCES.DASHBOARD : ROUTE_PATHS.SG.DASHBOARD,
      ]}
    >
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <QueryClientProvider client={client}>
          <ToastProvider>
            <PropositionsTableProvider
              canManage={options.canManage ?? true}
              formation={FormationEnum.SIEGE}
              outcomes={makeSessionOutcomes(FormationEnum.SIEGE)}
              sessionId={SESSION_ID}
            >
              <Header proposition={options.proposition} sessionId={SESSION_ID} />
            </PropositionsTableProvider>
          </ToastProvider>
        </QueryClientProvider>
      </IntlProvider>
    </MemoryRouter>,
  );
}

describe('Header rapporteur status', () => {
  it('announces when no rapporteur is assigned', () => {
    renderHeader({ proposition: makeSessionProposition({ rapporteurs: [] }) });

    expect(screen.getByText('Affectation non effectuée')).toBeInTheDocument();
  });

  it('lists rapporteurs when the current user is not one of them', () => {
    renderHeader({ proposition: makeSessionProposition({ rapporteurs: [OTHER_RAPPORTEUR] }) });

    expect(screen.getByText('Marie LEFEVRE')).toBeInTheDocument();
    expect(screen.queryByText('Vous êtes rapporteur')).not.toBeInTheDocument();
  });

  it('highlights the current user as a rapporteur, with co-rapporteurs', () => {
    renderHeader({
      proposition: makeSessionProposition({ rapporteurs: [CURRENT_USER, OTHER_RAPPORTEUR] }),
    });

    expect(screen.getByText('Vous êtes rapporteur')).toBeInTheDocument();
    expect(screen.getByText('avec')).toBeInTheDocument();
    expect(screen.getByText('Marie LEFEVRE')).toBeInTheDocument();
    expect(screen.queryByText('Jean PETIT')).not.toBeInTheDocument();
  });

  it('marks the current user as the sole rapporteur, without co-rapporteurs', () => {
    renderHeader({ proposition: makeSessionProposition({ rapporteurs: [CURRENT_USER] }) });

    expect(screen.getByText('Vous êtes rapporteur')).toBeInTheDocument();
    expect(screen.queryByText('avec')).not.toBeInTheDocument();
    expect(screen.queryByText('Jean PETIT')).not.toBeInTheDocument();
  });

  it('links to the rapport of the current user when they have one', () => {
    renderHeader({
      isSg: false,
      myRapport: { id: 'rapport-1', state: 'IN_PROGRESS' },
      proposition: makeSessionProposition({ rapporteurs: [CURRENT_USER] }),
    });

    expect(screen.getByRole('link', { name: 'Voir mon rapport' })).toHaveAttribute(
      'href',
      getGdsRapportPath('rapport-1'),
    );
  });

  it('lists the membres déportés to a membre, under the rapporteurs', () => {
    renderHeader({
      isSg: false,
      proposition: makeSessionProposition({
        membresDeportes: [OTHER_RAPPORTEUR],
        rapporteurs: [CURRENT_USER],
      }),
    });

    expect(screen.getByText('Membre déporté :')).toBeVisible();
    expect(screen.getByText('Marie LEFEVRE')).toBeVisible();
  });

  it('leaves the membres déportés to the outcome section for the secrétariat général', () => {
    renderHeader({
      proposition: makeSessionProposition({
        membresDeportes: [OTHER_RAPPORTEUR],
        rapporteurs: [CURRENT_USER],
      }),
    });

    expect(screen.queryByText('Membre déporté :')).not.toBeInTheDocument();
  });

  it('hides the rapport link when the current user has no rapport', () => {
    renderHeader({ proposition: makeSessionProposition({ rapporteurs: [OTHER_RAPPORTEUR] }) });

    expect(screen.queryByRole('link', { name: 'Voir mon rapport' })).not.toBeInTheDocument();
  });

  it('flags a rapporteur excluded from the juridiction of the proposition', () => {
    renderHeader({
      proposition: makeSessionProposition({
        excludedJuridictionConflicts: [{ juridiction: LYON, membre: OTHER_RAPPORTEUR }],
        rapporteurs: [OTHER_RAPPORTEUR],
      }),
    });

    expect(
      screen.getByText("Juridiction exclue pour Marie LEFEVRE : Cour d'appel de Lyon"),
    ).toBeInTheDocument();
  });

  it('names every excluded juridiction of the proposition for the same rapporteur', () => {
    renderHeader({
      proposition: makeSessionProposition({
        excludedJuridictionConflicts: [
          { juridiction: LYON, membre: OTHER_RAPPORTEUR },
          { juridiction: RENNES, membre: OTHER_RAPPORTEUR },
        ],
        rapporteurs: [OTHER_RAPPORTEUR],
      }),
    });

    expect(
      screen.getByText(
        "Juridictions exclues pour Marie LEFEVRE : Cour d'appel de Lyon et Cour d'appel de Rennes",
      ),
    ).toBeInTheDocument();
  });
});

describe('Header edition', () => {
  afterEach(() => vi.restoreAllMocks());

  it('offers the edit button when the table is editable and the proposition is updatable', () => {
    renderHeader({
      canManage: true,
      proposition: makeSessionProposition({ content: { lockedReason: null } }),
    });

    expect(screen.getByRole('button', { name: 'Modifier' })).toBeInTheDocument();
  });

  it('hides the edit button for a membre (table not editable)', () => {
    renderHeader({
      canManage: false,
      proposition: makeSessionProposition({ content: { lockedReason: null } }),
    });

    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();
  });

  it('hides the edit button when the proposition is not updatable', () => {
    renderHeader({
      canManage: true,
      proposition: makeSessionProposition({ canUpdate: false }),
    });

    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();
  });

  it('swaps read controls for edit controls, and cancel restores read mode', async () => {
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      proposition: makeSessionProposition({ content: { lockedReason: null }, rapporteurs: [] }),
    });

    expect(screen.getByText('Affectation non effectuée')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Modifier' }));

    expect(screen.getByRole('button', { name: 'Valider' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Affecter un rapporteur/ })).toBeInTheDocument();
    expect(screen.queryByText('Affectation non effectuée')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.getByRole('button', { name: 'Modifier' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Valider' })).not.toBeInTheDocument();
  });

  it('saves only the priorities when they alone changed, then leaves edit mode', async () => {
    const affectRapporteurs = vi.spyOn($api.sessions, 'affectRapporteurs');
    const updatePriorities = vi
      .spyOn($api.sessions, 'updatePropositionsPriorities')
      .mockResolvedValue({} as Awaited<ReturnType<typeof $api.sessions.updatePropositionsPriorities>>);
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      proposition: makeSessionProposition({
        content: { lockedReason: null },
        priorities: [PrioriteEnum.ETOILE],
        rapporteurs: [OTHER_RAPPORTEUR],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    await user.click(screen.getByRole('button', { name: 'Retirer Étoilé' }));
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(affectRapporteurs).not.toHaveBeenCalled();
    expect(updatePriorities).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { items: [{ priorities: [], propositionId: 'proposition' }] },
        path: { sessionId: SESSION_ID },
      }),
    );

    expect(await screen.findByRole('button', { name: 'Modifier' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Valider' })).not.toBeInTheDocument();
  });

  it('saves only the rapporteurs when they alone changed, then leaves edit mode', async () => {
    const affectRapporteurs = vi.spyOn($api.sessions, 'affectRapporteurs').mockResolvedValue({} as never);
    const updatePriorities = vi.spyOn($api.sessions, 'updatePropositionsPriorities');
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      proposition: makeSessionProposition({
        content: { lockedReason: null },
        priorities: [PrioriteEnum.ETOILE],
        rapporteurs: [OTHER_RAPPORTEUR],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    await user.click(screen.getByRole('button', { name: /Affecter un rapporteur/ }));
    await user.click(await screen.findByRole('option', { name: /Marie LEFEVRE/ }));
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(updatePriorities).not.toHaveBeenCalled();
    expect(affectRapporteurs).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { items: [{ propositionId: 'proposition', rapporteurIds: [] }] },
        path: { sessionId: SESSION_ID },
      }),
    );

    expect(await screen.findByRole('button', { name: 'Modifier' })).toBeInTheDocument();
  });

  it('keeps the membres the API refuses to affect out of the rapporteurs', async () => {
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      proposition: makeSessionProposition({
        content: { lockedReason: null },
        nonAffectableMembres: [{ id: OTHER_RAPPORTEUR.id, reason: 'DEPORTE' }],
        rapporteurs: [],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    await user.click(screen.getByRole('button', { name: /Affecter un rapporteur/ }));

    expect(await screen.findByRole('option', { name: 'Marie LEFEVRE (déport)' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Jean PETIT' })).toBeEnabled();
  });

  it('tells the priorities were not saved and stays in edit mode', async () => {
    vi.spyOn($api.sessions, 'updatePropositionsPriorities').mockRejectedValue(new Error('Bad Gateway'));
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      proposition: makeSessionProposition({
        content: { lockedReason: null },
        priorities: [PrioriteEnum.ETOILE],
        rapporteurs: [OTHER_RAPPORTEUR],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    await user.click(screen.getByRole('button', { name: 'Retirer Étoilé' }));
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(await screen.findByText("Les priorités n'ont pas été enregistrées")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Valider' })).toBeInTheDocument();
  });
});

describe('Header missing second rapporteur', () => {
  // jsdom implements no layout, so scrollIntoView is absent from Element.prototype
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('stays silent on a poste expecting no particular rapporteurs', () => {
    renderHeader({
      proposition: makeSessionProposition({ expectedRapporteursCount: null, rapporteurs: [] }),
    });

    expect(screen.queryByText('2 rapporteurs sont attendus pour ce poste')).not.toBeInTheDocument();
  });

  it('opens the affectation and focuses the rapporteur select', async () => {
    const user = userEvent.setup();
    renderHeader({
      proposition: makeSessionProposition({
        content: { lockedReason: null },
        expectedRapporteursCount: 2,
        rapporteurs: [OTHER_RAPPORTEUR],
      }),
    });

    expect(screen.getByText('2 rapporteurs sont attendus pour ce poste')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Affecter' }));

    expect(screen.getByRole('button', { name: /Affecter un rapporteur/ })).toHaveFocus();
  });

  it('keeps warning until a second rapporteur is selected', async () => {
    const user = userEvent.setup();
    renderHeader({
      proposition: makeSessionProposition({
        content: { lockedReason: null },
        expectedRapporteursCount: 2,
        rapporteurs: [OTHER_RAPPORTEUR],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Affecter' }));
    expect(screen.getByText('2 rapporteurs sont attendus pour ce poste')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Affecter un rapporteur/ }));
    await user.click(screen.getByRole('option', { name: /Jean PETIT/ }));

    expect(screen.queryByText('2 rapporteurs sont attendus pour ce poste')).not.toBeInTheDocument();
  });
});

describe('Header prior follow-ups', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the follow-ups given to the latest observations of the magistrat, in the served order', () => {
    renderHeader({
      priorFollowUps: [
        { comments: [], value: 'REFERENCE' },
        { comments: [], value: 'ALERT' },
        { comments: [], value: 'INTERESTING' },
      ],
      proposition: makeSessionProposition(),
    });

    const followUps = screen.getByRole('list', { name: 'Suite donnée à ses dernières observations' });
    expect(
      within(followUps)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Recommandation', 'Signalement', "Digne d'intérêt"]);
  });

  it('shows the comments of a follow-up next to its badge', () => {
    renderHeader({
      priorFollowUps: [
        { comments: [], value: 'REFERENCE' },
        { comments: ['Absences répétées', 'Retards'], value: 'ALERT' },
      ],
      proposition: makeSessionProposition(),
    });

    const [reference, alert] = within(
      screen.getByRole('list', { name: 'Suite donnée à ses dernières observations' }),
    ).getAllByRole('listitem');
    expect(reference).toHaveTextContent(/^Recommandation$/);
    expect(within(alert!).getByText('Signalement')).toBeVisible();
    expect(within(alert!).getByText('Absences répétées')).toBeVisible();
    expect(within(alert!).getByText('Retards')).toBeVisible();
  });

  it('keeps the follow-ups out of the name of the magistrat heading', () => {
    renderHeader({
      priorFollowUps: [{ comments: ['Absences répétées'], value: 'ALERT' }],
      proposition: makeSessionProposition(),
    });

    expect(screen.getByRole('heading')).toHaveAccessibleName('Camille DURANDVers LOLFI');
  });

  it('tells a failed loading apart from no follow-up, and loads them again on demand', async () => {
    vi.spyOn($api.observations, 'findPriorFollowUps')
      .mockRejectedValueOnce(new Error('Bad Gateway'))
      .mockResolvedValueOnce({ data: { followUps: [{ comments: [], value: 'ALERT' }] } } as never);
    renderHeader({ priorFollowUps: 'fetched', proposition: makeSessionProposition() });

    expect(
      await screen.findByText("La suite donnée à ses dernières observations n'a pas pu être chargée."),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    const followUps = await screen.findByRole('list', { name: 'Suite donnée à ses dernières observations' });
    expect(within(followUps).getByText('Signalement')).toBeVisible();
  });

  it('shows nothing when the latest observations got no follow-up', () => {
    renderHeader({ priorFollowUps: [], proposition: makeSessionProposition() });

    expect(
      screen.queryByRole('list', { name: 'Suite donnée à ses dernières observations' }),
    ).not.toBeInTheDocument();
  });
});

describe('Header accessibility', () => {
  it('passes basic accessibility checks', async () => {
    const { container } = renderHeader({
      myRapport: { id: 'rapport-1', state: 'IN_PROGRESS' },
      priorFollowUps: [
        { comments: [], value: 'REFERENCE' },
        { comments: ['Absences répétées'], value: 'ALERT' },
      ],
      proposition: makeSessionProposition({
        membresDeportes: [OTHER_RAPPORTEUR],
        rapporteurs: [CURRENT_USER],
      }),
    });

    expect(await axe(container)).toHaveNoViolations();
  });
});
