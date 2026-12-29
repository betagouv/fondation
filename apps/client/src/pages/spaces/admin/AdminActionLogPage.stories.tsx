import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';

import { PageStory } from '@/shared/storybook/PageStory';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { ListedActionLogFiltersDto, ListedActionLogsDto } from '@api/types';

import { AdminActionLogPage } from './AdminActionLogPage';

type ListedActionLog = ListedActionLogsDto['items'][number];

const SECRETARIAT_GENERAL = { id: '00000000-0000-4000-8000-000000000001', label: 'Simon SECRÉTARIAT' };
const MEMBRE = { id: '00000000-0000-4000-8000-000000000002', label: 'Sabine SIÈGE' };
const ADMIN = { id: '00000000-0000-4000-8000-000000000003', label: 'Alice ADMIN' };
const SESSION = { id: '00000000-0000-4000-8000-000000000010', label: 'T 12/03/2026 (Transparence de mars)' };
const DELETED_SESSION = {
  id: '00000000-0000-4000-8000-000000000011',
  label: 'T 05/02/2026 (Transparence de février)',
};

function lineOf(
  id: string,
  at: string,
  action: ListedActionLog['action'],
  target: ListedActionLog['target'],
  people: Pick<ListedActionLog, 'impersonator' | 'person'> = {
    impersonator: null,
    person: SECRETARIAT_GENERAL,
  },
): ListedActionLog {
  return { action, at, id, ...people, target };
}

const LINES: ListedActionLog[] = [
  lineOf(
    'line-1',
    '2026-11-30T09:12:00.000Z',
    { id: 'AFFECTATIONS_PUBLISHED', label: 'Publication aux membres' },
    { label: SESSION.label, page: { sessionId: SESSION.id, type: 'SESSION' } },
  ),
  lineOf(
    'line-2',
    '2026-11-30T08:47:00.000Z',
    { id: 'RAPPORTEURS_AFFECTED', label: "Affectation ou changement d'affectation d'un rapporteur" },
    {
      label: `${SESSION.label} · dossier n° 12`,
      page: {
        nominationFileId: '00000000-0000-4000-8000-000000000020',
        sessionId: SESSION.id,
        type: 'NOMINATION_FILE',
      },
    },
  ),
  lineOf(
    'line-3',
    '2026-11-29T16:05:00.000Z',
    { id: 'NOMINATION_FILE_OUTCOME_DEFINED', label: "Renseignement ou modification d'une issue" },
    { label: SESSION.label, page: { sessionId: SESSION.id, type: 'SESSION' } },
    { impersonator: ADMIN, person: MEMBRE },
  ),
  lineOf(
    'line-4',
    '2026-11-28T10:30:00.000Z',
    { id: 'SESSION_DELETED', label: "Suppression d'une session" },
    { label: `${DELETED_SESSION.label} (supprimée)`, page: null },
  ),
  lineOf(
    'line-5',
    '2026-11-27T14:00:00.000Z',
    { id: 'SESSION_VALIDATED', label: "Validation des données d'une nouvelle session" },
    { label: SESSION.label, page: { sessionId: SESSION.id, type: 'SESSION' } },
  ),
];

const FILTERS: ListedActionLogFiltersDto = {
  // in the order of their label, as the API sends them
  actions: [
    { id: 'RAPPORTEURS_AUTO_AFFECTED', label: 'Affectation automatique des rapporteurs' },
    { id: 'RAPPORTEURS_AFFECTED', label: "Affectation ou changement d'affectation d'un rapporteur" },
    { id: 'OBSERVATION_ADDED', label: "Ajout d'une observation" },
    { id: 'SESSION_ARCHIVED', label: "Archivage d'une session" },
    { id: 'LOGGED_IN', label: 'Connexion' },
    { id: 'IMPERSONATION_STARTED', label: "Début d'une connexion en tant qu'un autre utilisateur" },
    { id: 'LOGGED_OUT', label: 'Déconnexion' },
    { id: 'RAPPORT_UPDATED', label: "Dernière modification d'un rapport" },
    { id: 'AFFECTATIONS_PUBLISHED', label: 'Publication aux membres' },
    { id: 'NOMINATION_FILE_OUTCOME_DEFINED', label: "Renseignement ou modification d'une issue" },
    { id: 'SESSION_DELETED', label: "Suppression d'une session" },
    { id: 'SESSION_VALIDATED', label: "Validation des données d'une nouvelle session" },
  ],
  defaultPeriod: 'LAST_7_DAYS',
  kinds: [
    { id: 'UPDATE', label: 'Modification' },
    { id: 'DELETION', label: 'Suppression' },
    { id: 'VALIDATION', label: 'Validation' },
  ],
  oldestAt: '2026-11-25T08:00:00.000Z',
  periods: [
    { id: 'LAST_7_DAYS', label: '7 derniers jours' },
    { id: 'LAST_30_DAYS', label: '30 derniers jours' },
    { id: 'LAST_3_MONTHS', label: '3 derniers mois' },
    { id: 'LAST_YEAR', label: '1 an' },
  ],
  persons: [ADMIN, MEMBRE, SECRETARIAT_GENERAL],
  retention: 'un an',
  sessions: [SESSION, { id: DELETED_SESSION.id, label: `${DELETED_SESSION.label} (supprimée)` }],
};

function AdminActionLogPageStory(props: { empty: boolean; loadFails: boolean }) {
  return (
    <PageStory
      // a control changes the answers of the API: the page loads them again
      key={`${props.empty}-${props.loadFails}`}
      location={ROUTE_PATHS.ADMIN.ACTION_LOG}
      path={ROUTE_PATHS.ADMIN.ACTION_LOG}
      view="sg"
    >
      <AdminActionLogPage />
    </PageStory>
  );
}

const meta = {
  args: { empty: false, loadFails: false },
  argTypes: {
    empty: { control: 'boolean', description: 'Aucune action sur la période.' },
    loadFails: { control: 'boolean', description: "L'API répond par une erreur." },
  },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get('*/api/action-logs/v1/filters', () => HttpResponse.json<ListedActionLogFiltersDto>(FILTERS)),
      http.get('*/api/action-logs/v1', () => {
        if (args.loadFails) return new HttpResponse(null, { status: 500 });

        const items = args.empty ? [] : LINES;
        return HttpResponse.json<ListedActionLogsDto>({
          currentPageIndex: 1,
          items,
          totalCount: items.length,
        });
      }),
    );
  },
  component: AdminActionLogPageStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/ActionLog',
} satisfies Meta<typeof AdminActionLogPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
