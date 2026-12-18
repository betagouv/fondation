import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { NominationFilesTableProvider } from '@/features/nomination-files-table/context/NominationFilesTableProvider';
import { frFormat } from '@/i18n/formats';
import { FormationEnum } from '@/shared/enums/formation.enum';
import { PrioriteEnum } from '@/shared/enums/priorite.enum';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionNominationFile } from '@/test-utils/factories/session-nomination-file.factory';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';
import { getGdsReportPath, ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundNominationFileMembersReportDto, FoundPriorFollowUpsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';
import { memberKeys, type ListMembersOptions } from '@queries/members.queries';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';
import { observationKeys } from '@queries/observations.queries';
import { reportKeys } from '@queries/reports.queries';

import { Header } from './Header';

const SESSION_ID = 'session-1';
const CURRENT_USER_ID = 'current-user';

const CURRENT_USER = { firstName: 'Jean', id: CURRENT_USER_ID, lastName: 'Petit' };
const OTHER_REPORTER = { firstName: 'Marie', id: 'reporter-1', lastName: 'Lefevre' };
const LYON = { id: 'CA  LYON', label: "Cour d'appel de Lyon" };
const RENNES = { id: 'CA  RENNES', label: "Cour d'appel de Rennes" };

function renderHeader(options: {
  canManage?: boolean;
  isSg?: boolean;
  myReport?: FoundNominationFileMembersReportDto['report'];
  nominationFile: SessionNominationFile;
  /** `fetched` leaves the follow-ups to the API, mocked by the test */
  priorFollowUps?: FoundPriorFollowUpsDto['followUps'] | 'fetched';
}) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  const memberListOptions: ListMembersOptions = {
    formations: ['COMMUN', FormationEnum.SIEGE],
    pagination: { pageIndex: 0, pageSize: 100 },
  };
  client.setQueryData(authKeys.introspectSession(), { ...CURRENT_USER, gender: 'FEMALE' });
  const members = {
    items: [
      { ...CURRENT_USER, excludedJurisdictions: [], status: 'ACTIVE' },
      { ...OTHER_REPORTER, excludedJurisdictions: [], status: 'ACTIVE' },
    ],
  };
  client.setQueryData(memberKeys.listMembers(memberListOptions), members);
  client.setQueryData(
    reportKeys.myReport({ nominationFileId: options.nominationFile.id }),
    options.myReport ?? null,
  );
  if (options.priorFollowUps !== 'fetched') {
    client.setQueryData(
      observationKeys.priorFollowUps({ nominationFileId: options.nominationFile.id, sessionId: SESSION_ID }),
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
            <NominationFilesTableProvider
              canManage={options.canManage ?? true}
              formation={FormationEnum.SIEGE}
              outcomes={makeSessionOutcomes(FormationEnum.SIEGE)}
              sessionId={SESSION_ID}
            >
              <Header nominationFile={options.nominationFile} sessionId={SESSION_ID} />
            </NominationFilesTableProvider>
          </ToastProvider>
        </QueryClientProvider>
      </IntlProvider>
    </MemoryRouter>,
  );
}

describe('Header reporter status', () => {
  it('announces when no reporter is assigned', () => {
    renderHeader({ nominationFile: makeSessionNominationFile({ reporters: [] }) });

    expect(screen.getByText('Affectation non effectuée')).toBeInTheDocument();
  });

  it('lists reporters when the current user is not one of them', () => {
    renderHeader({ nominationFile: makeSessionNominationFile({ reporters: [OTHER_REPORTER] }) });

    expect(screen.getByText('Marie LEFEVRE')).toBeInTheDocument();
    expect(screen.queryByText('Vous êtes rapporteur')).not.toBeInTheDocument();
  });

  it('highlights the current user as a reporter, with co-reporters', () => {
    renderHeader({
      nominationFile: makeSessionNominationFile({ reporters: [CURRENT_USER, OTHER_REPORTER] }),
    });

    expect(screen.getByText('Vous êtes rapporteur')).toBeInTheDocument();
    expect(screen.getByText('avec')).toBeInTheDocument();
    expect(screen.getByText('Marie LEFEVRE')).toBeInTheDocument();
    expect(screen.queryByText('Jean PETIT')).not.toBeInTheDocument();
  });

  it('marks the current user as the sole reporter, without co-reporters', () => {
    renderHeader({ nominationFile: makeSessionNominationFile({ reporters: [CURRENT_USER] }) });

    expect(screen.getByText('Vous êtes rapporteur')).toBeInTheDocument();
    expect(screen.queryByText('avec')).not.toBeInTheDocument();
    expect(screen.queryByText('Jean PETIT')).not.toBeInTheDocument();
  });

  it('links to the report of the current user when they have one', () => {
    renderHeader({
      isSg: false,
      myReport: { id: 'report-1', state: 'IN_PROGRESS' },
      nominationFile: makeSessionNominationFile({ reporters: [CURRENT_USER] }),
    });

    expect(screen.getByRole('link', { name: 'Voir mon rapport' })).toHaveAttribute(
      'href',
      getGdsReportPath('report-1'),
    );
  });

  it('lists the recused members to a member, under the reporters', () => {
    renderHeader({
      isSg: false,
      nominationFile: makeSessionNominationFile({
        recusedMembers: [OTHER_REPORTER],
        reporters: [CURRENT_USER],
      }),
    });

    expect(screen.getByText('Membre déporté :')).toBeVisible();
    expect(screen.getByText('Marie LEFEVRE')).toBeVisible();
  });

  it('leaves the recused members to the outcome section for the secretariat general', () => {
    renderHeader({
      nominationFile: makeSessionNominationFile({
        recusedMembers: [OTHER_REPORTER],
        reporters: [CURRENT_USER],
      }),
    });

    expect(screen.queryByText('Membre déporté :')).not.toBeInTheDocument();
  });

  it('hides the report link when the current user has no report', () => {
    renderHeader({ nominationFile: makeSessionNominationFile({ reporters: [OTHER_REPORTER] }) });

    expect(screen.queryByRole('link', { name: 'Voir mon rapport' })).not.toBeInTheDocument();
  });

  it('flags a reporter excluded from the jurisdiction of the file', () => {
    renderHeader({
      nominationFile: makeSessionNominationFile({
        excludedJurisdictionConflicts: [{ jurisdiction: LYON, member: OTHER_REPORTER }],
        reporters: [OTHER_REPORTER],
      }),
    });

    expect(
      screen.getByText("Juridiction exclue pour Marie LEFEVRE : Cour d'appel de Lyon"),
    ).toBeInTheDocument();
  });

  it('names every excluded jurisdiction of the file for the same reporter', () => {
    renderHeader({
      nominationFile: makeSessionNominationFile({
        excludedJurisdictionConflicts: [
          { jurisdiction: LYON, member: OTHER_REPORTER },
          { jurisdiction: RENNES, member: OTHER_REPORTER },
        ],
        reporters: [OTHER_REPORTER],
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

  it('offers the edit button when the table is editable and the file is updatable', () => {
    renderHeader({
      canManage: true,
      nominationFile: makeSessionNominationFile({ content: { lockedReason: null } }),
    });

    expect(screen.getByRole('button', { name: 'Modifier' })).toBeInTheDocument();
  });

  it('hides the edit button for a member (table not editable)', () => {
    renderHeader({
      canManage: false,
      nominationFile: makeSessionNominationFile({ content: { lockedReason: null } }),
    });

    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();
  });

  it('hides the edit button when the file is not updatable', () => {
    renderHeader({
      canManage: true,
      nominationFile: makeSessionNominationFile({ canUpdate: false }),
    });

    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();
  });

  it('swaps read controls for edit controls, and cancel restores read mode', async () => {
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      nominationFile: makeSessionNominationFile({ content: { lockedReason: null }, reporters: [] }),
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
    const affectReporters = vi.spyOn($api.sessions, 'affectReporters');
    const updatePriorities = vi
      .spyOn($api.sessions, 'updateNominationFilesPriorities')
      .mockResolvedValue({} as Awaited<ReturnType<typeof $api.sessions.updateNominationFilesPriorities>>);
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      nominationFile: makeSessionNominationFile({
        content: { lockedReason: null },
        priorities: [PrioriteEnum.ETOILE],
        reporters: [OTHER_REPORTER],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    await user.click(screen.getByRole('button', { name: 'Retirer Étoilé' }));
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(affectReporters).not.toHaveBeenCalled();
    expect(updatePriorities).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { items: [{ nominationFileId: 'nomination-file', priorities: [] }] },
        path: { sessionId: SESSION_ID },
      }),
    );

    expect(await screen.findByRole('button', { name: 'Modifier' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Valider' })).not.toBeInTheDocument();
  });

  it('saves only the reporters when they alone changed, then leaves edit mode', async () => {
    const affectReporters = vi.spyOn($api.sessions, 'affectReporters').mockResolvedValue({} as never);
    const updatePriorities = vi.spyOn($api.sessions, 'updateNominationFilesPriorities');
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      nominationFile: makeSessionNominationFile({
        content: { lockedReason: null },
        priorities: [PrioriteEnum.ETOILE],
        reporters: [OTHER_REPORTER],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    await user.click(screen.getByRole('button', { name: /Affecter un rapporteur/ }));
    await user.click(await screen.findByRole('option', { name: /Marie LEFEVRE/ }));
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(updatePriorities).not.toHaveBeenCalled();
    expect(affectReporters).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { items: [{ nominationFileId: 'nomination-file', reporterIds: [] }] },
        path: { sessionId: SESSION_ID },
      }),
    );

    expect(await screen.findByRole('button', { name: 'Modifier' })).toBeInTheDocument();
  });

  it('keeps the members the API refuses to affect out of the reporters', async () => {
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      nominationFile: makeSessionNominationFile({
        content: { lockedReason: null },
        nonAffectableMembers: [{ id: OTHER_REPORTER.id, reason: 'RECUSED' }],
        reporters: [],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    await user.click(screen.getByRole('button', { name: /Affecter un rapporteur/ }));

    expect(await screen.findByRole('option', { name: 'Marie LEFEVRE (déport)' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Jean PETIT' })).toBeEnabled();
  });

  it('tells the priorities were not saved and stays in edit mode', async () => {
    vi.spyOn($api.sessions, 'updateNominationFilesPriorities').mockRejectedValue(new Error('Bad Gateway'));
    const user = userEvent.setup();
    renderHeader({
      canManage: true,
      nominationFile: makeSessionNominationFile({
        content: { lockedReason: null },
        priorities: [PrioriteEnum.ETOILE],
        reporters: [OTHER_REPORTER],
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    await user.click(screen.getByRole('button', { name: 'Retirer Étoilé' }));
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(await screen.findByText("Les priorités n'ont pas été enregistrées")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Valider' })).toBeInTheDocument();
  });
});

describe('Header missing second reporter', () => {
  // jsdom implements no layout, so scrollIntoView is absent from Element.prototype
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('stays silent on a position expecting no particular reporters', () => {
    renderHeader({
      nominationFile: makeSessionNominationFile({ expectedReportersCount: null, reporters: [] }),
    });

    expect(screen.queryByText('2 rapporteurs sont attendus pour ce poste')).not.toBeInTheDocument();
  });

  it('opens the affectation and focuses the reporter select', async () => {
    const user = userEvent.setup();
    renderHeader({
      nominationFile: makeSessionNominationFile({
        content: { lockedReason: null },
        expectedReportersCount: 2,
        reporters: [OTHER_REPORTER],
      }),
    });

    expect(screen.getByText('2 rapporteurs sont attendus pour ce poste')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Affecter' }));

    expect(screen.getByRole('button', { name: /Affecter un rapporteur/ })).toHaveFocus();
  });

  it('keeps warning until a second reporter is selected', async () => {
    const user = userEvent.setup();
    renderHeader({
      nominationFile: makeSessionNominationFile({
        content: { lockedReason: null },
        expectedReportersCount: 2,
        reporters: [OTHER_REPORTER],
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
      nominationFile: makeSessionNominationFile(),
      priorFollowUps: [
        { comments: [], value: 'REFERENCE' },
        { comments: [], value: 'ALERT' },
        { comments: [], value: 'INTERESTING' },
      ],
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
      nominationFile: makeSessionNominationFile(),
      priorFollowUps: [
        { comments: [], value: 'REFERENCE' },
        { comments: ['Absences répétées', 'Retards'], value: 'ALERT' },
      ],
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
      nominationFile: makeSessionNominationFile(),
      priorFollowUps: [{ comments: ['Absences répétées'], value: 'ALERT' }],
    });

    expect(screen.getByRole('heading')).toHaveAccessibleName('Camille DURANDVers LOLFI');
  });

  it('tells a failed loading apart from no follow-up, and loads them again on demand', async () => {
    vi.spyOn($api.observations, 'findPriorFollowUps')
      .mockRejectedValueOnce(new Error('Bad Gateway'))
      .mockResolvedValueOnce({ data: { followUps: [{ comments: [], value: 'ALERT' }] } } as never);
    renderHeader({ nominationFile: makeSessionNominationFile(), priorFollowUps: 'fetched' });

    expect(
      await screen.findByText("La suite donnée à ses dernières observations n'a pas pu être chargée."),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    const followUps = await screen.findByRole('list', { name: 'Suite donnée à ses dernières observations' });
    expect(within(followUps).getByText('Signalement')).toBeVisible();
  });

  it('shows nothing when the latest observations got no follow-up', () => {
    renderHeader({ nominationFile: makeSessionNominationFile(), priorFollowUps: [] });

    expect(
      screen.queryByRole('list', { name: 'Suite donnée à ses dernières observations' }),
    ).not.toBeInTheDocument();
  });
});

describe('Header accessibility', () => {
  it('passes basic accessibility checks', async () => {
    const { container } = renderHeader({
      myReport: { id: 'report-1', state: 'IN_PROGRESS' },
      nominationFile: makeSessionNominationFile({
        recusedMembers: [OTHER_REPORTER],
        reporters: [CURRENT_USER],
      }),
      priorFollowUps: [
        { comments: [], value: 'REFERENCE' },
        { comments: ['Absences répétées'], value: 'ALERT' },
      ],
    });

    expect(await axe(container)).toHaveNoViolations();
  });
});
