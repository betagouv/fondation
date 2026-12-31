import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { PageStory } from '@/shared/storybook/PageStory';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type {
  DetailedAdminUserDto,
  ListedAdminUserRolesDto,
  ListedFonctionsAuCsmAttribueesDto,
} from '@api/types';

import { AdminUserDetailPage } from './AdminUserDetailPage';

const ACCOUNTS = ['secretariat', 'membre'] as const;
type Account = (typeof ACCOUNTS)[number];
const STATUSES = ['ACTIVE', 'DEACTIVATED'] as const satisfies readonly DetailedAdminUserDto['status'][];
type Status = (typeof STATUSES)[number];
const AUTHOR = { id: 'admin-1', name: 'Claire MARTIN' };

const USERS = {
  membre: {
    email: 'helene.garnier@csm.justice.fr',
    firstName: 'Hélène',
    gender: 'FEMALE',
    id: 'user-2',
    isAdmin: false,
    isTechnical: false,
    lastName: 'Garnier',
    role: { group: 'MEMBRE', id: 'MEMBRE_SIEGE', label: 'Membre du siège' },
    titre: 'Mme la conseillère',
    titreDeDeport: 'la Première présidente',
  },
  secretariat: {
    email: 'marc.dupont@csm.justice.fr',
    firstName: 'Marc',
    gender: 'MALE',
    id: 'user-3',
    isAdmin: true,
    isTechnical: false,
    lastName: 'Dupont',
    role: { group: 'SECRETARIAT', id: 'SECRETAIRE_GENERAL_ADJOINT', label: 'Secrétaire général adjoint' },
    titre: null,
    titreDeDeport: null,
  },
} satisfies Record<
  Account,
  Omit<
    DetailedAdminUserDto,
    | 'assignableRoles'
    | 'canDeactivate'
    | 'canHoldAdminRight'
    | 'canImpersonate'
    | 'canManageTechnicalAccount'
    | 'canReactivate'
    | 'canResetPassword'
    | 'deactivatedAt'
    | 'status'
    | 'statusChanges'
  >
>;

const ROLE_GROUPS: ListedAdminUserRolesDto['items'] = [
  {
    id: 'PRESIDENCY',
    label: 'Présidents / Suppléants',
    roles: [
      { id: 'PRESIDENT_PARQUET', label: 'Président(e) de la formation du parquet' },
      { id: 'PRESIDENT_SIEGE', label: 'Président(e) de la formation du siège' },
      { id: 'PRESIDENT_SUPPLEANT_PARQUET', label: 'Président(e) suppléant(e) de la formation du parquet' },
      { id: 'PRESIDENT_SUPPLEANT_SIEGE', label: 'Président(e) suppléant(e) de la formation du siège' },
    ],
  },
  {
    id: 'MEMBRE',
    label: 'Membre',
    roles: [
      { id: 'MEMBRE_COMMUN', label: 'Membre commun' },
      { id: 'MEMBRE_PARQUET', label: 'Membre du parquet' },
      { id: 'MEMBRE_SIEGE', label: 'Membre du siège' },
    ],
  },
  {
    id: 'SECRETARIAT',
    label: 'Secrétariat général',
    roles: [
      { id: 'SECRETAIRE_GENERAL', label: 'Secrétaire général(e)' },
      { id: 'SECRETAIRE_GENERAL_ADJOINT', label: 'Secrétaire général(e) adjoint(e)' },
      { id: 'AGENT_DU_POLE_NOMINATION', label: 'Agent(e) du pôle nomination' },
    ],
  },
];

function AdminUserDetailPageStory(props: { account: Account; status: Status }) {
  return (
    <PageStory
      location={generatePath(ROUTE_PATHS.ADMIN.USER_DETAIL, { userId: USERS[props.account].id })}
      path={ROUTE_PATHS.ADMIN.USER_DETAIL}
      view="sg"
    >
      <AdminUserDetailPage />
    </PageStory>
  );
}

const meta = {
  title: 'Pages/Details/AdminUser',
  component: AdminUserDetailPageStory,
  parameters: { layout: 'fullscreen' },
  argTypes: {
    account: { control: 'inline-radio', options: ACCOUNTS },
    status: { control: 'inline-radio', options: STATUSES },
  },
  args: { account: 'secretariat', status: 'ACTIVE' },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get('*/api/administration/v1/fonctions-au-csm-attribuees', () =>
        HttpResponse.json<ListedFonctionsAuCsmAttribueesDto>({
          items: [
            {
              role: { id: 'PRESIDENT_SIEGE', label: 'Présidente de la formation du siège' },
              user: {
                id: 'user-1',
                name: 'Isabelle\u00A0GAUTHIER',
                nextRole: { id: 'MEMBRE_SIEGE', label: 'Membre du siège' },
              },
            },
          ],
        }),
      ),
      http.get('*/api/administration/v1/roles', () =>
        HttpResponse.json<ListedAdminUserRolesDto>({ items: ROLE_GROUPS }),
      ),
      http.get('*/api/administration/v1/users/:userId', ({ params }) => {
        const user = Object.values(USERS).find(({ id }) => id === params.userId);
        if (!user) return new HttpResponse(null, { status: 404 });

        return HttpResponse.json<DetailedAdminUserDto>({
          ...user,
          assignableRoles: ROLE_GROUPS.filter(({ id }) => !user.isAdmin || id === 'SECRETARIAT').flatMap(
            ({ roles }) => roles.map(({ id }) => id),
          ),
          canDeactivate: args.status === 'ACTIVE',
          canHoldAdminRight: user.role.group === 'SECRETARIAT',
          canImpersonate: args.status === 'ACTIVE' && user.role.group !== 'SECRETARIAT',
          canManageTechnicalAccount: false,
          canReactivate: args.status === 'DEACTIVATED',
          canResetPassword: args.status === 'ACTIVE',
          deactivatedAt: args.status === 'DEACTIVATED' ? '2026-10-21T12:32:00.000Z' : null,
          status: args.status,
          statusChanges:
            args.status === 'DEACTIVATED'
              ? [
                  { changedAt: '2026-10-21T12:32:00.000Z', changedBy: AUTHOR, status: 'DEACTIVATED' },
                  { changedAt: '2026-10-15T07:10:00.000Z', changedBy: AUTHOR, status: 'ACTIVE' },
                  { changedAt: '2026-10-14T16:05:00.000Z', changedBy: AUTHOR, status: 'DEACTIVATED' },
                  { changedAt: '2026-09-01T08:00:00.000Z', changedBy: null, status: 'ACTIVE' },
                ]
              : [
                  { changedAt: '2026-10-15T07:10:00.000Z', changedBy: AUTHOR, status: 'ACTIVE' },
                  { changedAt: '2026-10-14T16:05:00.000Z', changedBy: AUTHOR, status: 'DEACTIVATED' },
                  { changedAt: '2026-09-01T08:00:00.000Z', changedBy: null, status: 'ACTIVE' },
                ],
        });
      }),
    );
  },
} satisfies Meta<typeof AdminUserDetailPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
