import { Combobox } from '@base-ui/react/combobox';
import type { Meta, StoryObj } from '@storybook/react-vite';
import clsx from 'clsx';
import { http, HttpResponse } from 'msw';
import { createContext, useContext, useState } from 'react';

import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import {
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxList,
  ComboboxItem,
  ComboboxRoot,
} from '@/shared/ui/combobox';
import { ToastProvider } from '@/shared/ui/toast';
import type { FoundApplicationDto } from '@api/types';

import { ApplicationStatusBadge } from './ApplicationBadges';
import { ApplicationSidePanel, OpenApplicationButton } from './ApplicationSidePanel';

/** TEMPORAIRE : la piste retenue pour la section "Candidatures reçues", à proposer avant de la coder pour de vrai */

type State = 'ACTIVE' | 'CLOSED' | 'INACTIVE';
type Post = { id: string; label: string; shortLabel: string };
type Group = { label: string; posts: Post[] };
type Application = {
  lolfiId: string;
  magistrat: string;
  postId: string;
  state: State;
  submittedOn: string;
};

const CALL_TYPES = ['GENERAL', 'SPECIFIC', 'CCASS', 'SINGLE_POST'] as const;
type CallType = (typeof CALL_TYPES)[number];

const ofCity = (city: string) => (/^[AEIOUY]/.test(city) ? `d'${city}` : `de ${city}`);
const head = (fn: string, court: string, city: string) => ({
  id: `${court} ${city}`,
  label: `${fn} – ${court} ${ofCity(city)}`,
  shortLabel: `${court} ${ofCity(city)}`,
});
const courtOfCassation = (label: string) => ({ id: label, label, shortLabel: label });

/** the groups of the posts of each kind of call, as the API names them */
const GROUPS: Record<CallType, Group[]> = {
  CCASS: [
    {
      label: 'Poste',
      posts: [
        'Premier président',
        'Président de la chambre sociale',
        'Conseiller',
        'Conseiller (profilé) – chargé de mission à la première présidence',
        'Conseiller référendaire',
      ].map(courtOfCassation),
    },
  ],
  GENERAL: [
    {
      label: "Premier président de cour d'appel",
      posts: ['Lyon', 'Agen', 'Rennes', 'Toulouse'].map((city) =>
        head('Premier président', "Cour d'appel", city),
      ),
    },
    {
      label: 'Président de tribunal judiciaire',
      posts: ['Grasse', 'Nice', 'Auch', 'Cahors', 'Toulon', 'Vannes'].map((city) =>
        head('Président', 'Tribunal judiciaire', city),
      ),
    },
  ],
  SINGLE_POST: [{ label: 'Poste', posts: [head('Premier président', "Cour d'appel", 'Lyon')] }],
  // grouped by function as a general call: the API sends one group « Poste » for a specific call today
  SPECIFIC: [
    {
      label: "Premier président de cour d'appel",
      posts: [head('Premier président', "Cour d'appel", 'Lyon')],
    },
    {
      label: 'Président de tribunal judiciaire',
      posts: ['Grasse', 'Nice', 'Toulon'].map((city) => head('Président', 'Tribunal judiciaire', city)),
    },
  ],
};

const APPLICANTS: Omit<Application, 'postId'>[] = [
  { lolfiId: '104512', magistrat: 'ZOLA Émile', state: 'ACTIVE', submittedOn: '12/12/2026' },
  { lolfiId: '104649', magistrat: 'MARTIN Claire', state: 'ACTIVE', submittedOn: '10/12/2026' },
  { lolfiId: '104786', magistrat: 'ABEL Anne', state: 'INACTIVE', submittedOn: '08/12/2026' },
  { lolfiId: '104923', magistrat: 'VALÉRY Paul', state: 'CLOSED', submittedOn: '03/12/2026' },
  { lolfiId: '105060', magistrat: 'SAND George', state: 'ACTIVE', submittedOn: '11/12/2026' },
  { lolfiId: '105197', magistrat: 'HUGO Victor', state: 'ACTIVE', submittedOn: '09/12/2026' },
  { lolfiId: '105334', magistrat: 'COLETTE Sidonie', state: 'INACTIVE', submittedOn: '07/12/2026' },
];

/** the applicants spread over the first posts of the call, taken from each group in turn: three on the first, two on the next two */
function applicationsOf(groups: Group[]): Application[] {
  const longest = Math.max(...groups.map((group) => group.posts.length));
  const posts = Array.from({ length: longest }, (_, index) =>
    groups.flatMap((group) => group.posts[index] ?? []),
  );
  const inTurn = posts.flat();
  const spread = [0, 0, 0, 1, 1, 2, 2];
  return APPLICANTS.map((applicant, index) => ({
    ...applicant,
    postId: inTurn[Math.min(spread[index]!, inTurn.length - 1)]!.id,
  }));
}

const STATES: Record<State, { id: State; label: string }> = {
  ACTIVE: { id: 'ACTIVE', label: 'Active' },
  CLOSED: { id: 'CLOSED', label: 'Close' },
  INACTIVE: { id: 'INACTIVE', label: 'Retirée' },
};

// the colours of the badges of each state, as the counts of the tabs of the feedbacks
const COUNT_COLORS: Record<State, string> = {
  ACTIVE: 'bg-(--background-contrast-success) text-(--text-default-success)',
  CLOSED: 'bg-(--background-contrast-purple-glycine) text-(--text-label-purple-glycine)',
  INACTIVE: 'bg-(--background-contrast-grey-hover) text-(--text-default-grey)',
};

const COUNT = 'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded px-1.5 text-xs font-bold';
const SECTION_TITLE = 'fr-text--md fr-mb-2v font-bold text-(--text-title-grey)';

const idOf = (application: Application) => `${application.postId}-${application.lolfiId}`;
const OpenApplicationContext = createContext<(applicationId: string) => void>(() => {});

const LONG_STATE_LABELS: Record<State, string> = {
  ACTIVE: 'Candidature active',
  CLOSED: 'Candidature close',
  INACTIVE: 'Candidature retirée',
};

function dateOf(text: string) {
  const [day, month, year] = text.split('/').map(Number);
  return { day: day!, month: month!, year: year! };
}

/** what the API would give for an application of the example: the side panel shows it as the page does */
function foundApplicationOf(application: Application): FoundApplicationDto {
  return {
    attachment: { name: 'Curriculum vitae.pdf' },
    call: {
      deadline: { day: 15, month: 1, year: 2027 },
      id: 'call-1',
      label: 'Appel à candidatures général',
      publishedOn: { day: 1, month: 12, year: 2026 },
    },
    closedOn: application.state === 'CLOSED' ? { day: 5, month: 12, year: 2026 } : null,
    contact: { email: 'prenom.nom@example.fr', phone: '06 12 34 56 78' },
    magistrat: { name: application.magistrat },
    magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
    modifiedOn: null,
    priorProfession: null,
    relatedMagistrats: [],
    spouse: { profession: 'Avocate', workplace: 'Barreau de Lyon' },
    status: { id: application.state, label: LONG_STATE_LABELS[application.state] },
    submittedOn: dateOf(application.submittedOn),
    targetPosition: null,
    withdrawnOn: application.state === 'INACTIVE' ? { day: 13, month: 12, year: 2026 } : null,
  };
}

/** the tabs of the page that treats the feedbacks, set on the table: a count coloured as the badge of its state */
function StateTabs(props: {
  applications: Application[];
  onChange: (state: State | null) => void;
  value: State | null;
}) {
  const tabs: { label: string; state: State | null }[] = [
    { label: 'Actives', state: 'ACTIVE' },
    { label: 'Retirées', state: 'INACTIVE' },
    { label: 'Closes', state: 'CLOSED' },
    { label: 'Toutes', state: null },
  ];
  return (
    <ul className="fr-m-0 fr-p-0 flex min-h-10 w-full list-none gap-1" role="tablist">
      {tabs.map((tab) => {
        const current = tab.state === props.value;
        return (
          <li className="fr-p-0 flex flex-auto" key={tab.label} role="presentation">
            <button
              aria-selected={current}
              className={clsx(
                'fr-px-4v fr-py-2v flex w-full items-center justify-center gap-2 text-sm leading-5 font-medium whitespace-nowrap',
                current
                  ? 'relative z-3 -mb-px border-x border-t border-(--border-contrast-grey) bg-(--background-contrast-grey) text-(--text-active-blue-france)'
                  : 'bg-(--background-action-low-blue-france) text-(--text-action-high-blue-france) hover:bg-(--background-action-low-blue-france-hover)',
              )}
              onClick={() => props.onChange(tab.state)}
              role="tab"
              type="button"
            >
              {tab.label}
              <span
                className={clsx(
                  COUNT,
                  tab.state
                    ? COUNT_COLORS[tab.state]
                    : 'bg-(--background-alt-grey) text-(--text-mention-grey)',
                )}
              >
                {
                  props.applications.filter((application) => !tab.state || application.state === tab.state)
                    .length
                }
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// the tab chosen names what is missing
const EMPTY_LABELS: Record<State, string> = {
  ACTIVE: 'Aucune candidature active',
  CLOSED: 'Aucune candidature close',
  INACTIVE: 'Aucune candidature retirée',
};

/** the status filtered already says the state: the side panel of an application dates its withdrawal or its closure */
function ApplicationsTable(props: { applications: Application[]; state: State | null }) {
  const openApplication = useContext(OpenApplicationContext);
  const statusFiltered = props.state !== null;
  return (
    // framed as the tables of the application
    <div className="border border-(--border-contrast-grey)">
      <table className="w-full border-collapse text-sm text-(--text-default-grey) [&_td]:border-b [&_td]:border-(--border-default-grey) [&_td]:px-4 [&_td]:py-2 [&_th]:h-12 [&_th]:bg-(--background-contrast-grey) [&_th]:px-4 [&_th]:text-left [&_tr:last-child_td]:border-b-0">
        <thead>
          <tr>
            <th scope="col">Identifiant</th>
            <th scope="col">Magistrat</th>
            <th scope="col">Date de candidature</th>
            {!statusFiltered && <th scope="col">Statut</th>}
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {props.applications.length === 0 && (
            // as the empty tables of the application: the header stays, the message centred under it
            <tr>
              <td className="h-18 text-center text-(--text-mention-grey)" colSpan={statusFiltered ? 4 : 5}>
                {props.state ? EMPTY_LABELS[props.state] : 'Aucune candidature'}
              </td>
            </tr>
          )}
          {props.applications.map((application) => (
            <tr key={idOf(application)}>
              <td>{application.lolfiId}</td>
              <td>{application.magistrat}</td>
              <td>{application.submittedOn}</td>
              {!statusFiltered && (
                <td>
                  <ApplicationStatusBadge status={STATES[application.state]} />
                </td>
              )}
              <td>
                <OpenApplicationButton
                  applicationId={idOf(application)}
                  magistratName={application.magistrat}
                  onClick={() => openApplication(idOf(application))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * the field and the tabs on one line, the field without the margin the DSFR leaves under it so their bottoms line up,
 * then the posts that received an application and the table of the post chosen. A call of a single post has neither
 * field nor list, as today
 */
function ReceivedApplications(props: { applications: Application[]; groups: Group[] }) {
  const posts = props.groups.flatMap((group) => group.posts);
  const ofPost = (postId: string) =>
    props.applications.filter((application) => application.postId === postId);
  const activeCountOf = (postId: string) => ofPost(postId).filter(({ state }) => state === 'ACTIVE').length;
  const applied = posts.filter(({ id }) => ofPost(id).length > 0);
  const [postId, setPostId] = useState((applied[0] ?? posts[0])!.id);
  const [state, setState] = useState<State | null>('ACTIVE');
  const shown = ofPost(postId).filter((application) => !state || application.state === state);
  const grouped = props.groups.length > 1;
  // every post of the call in the list of the field, by group, those with an active application first
  const items = props.groups.map((group) => ({
    items: group.posts.toSorted((a, b) => activeCountOf(b.id) - activeCountOf(a.id)),
    value: group.label,
  }));

  const table = (
    <div>
      <StateTabs applications={ofPost(postId)} onChange={setState} value={state} />
      <ApplicationsTable applications={shown} state={state} />
    </div>
  );
  if (posts.length === 1) return table;

  return (
    <div className="grid items-end gap-x-6 md:grid-cols-[24rem_minmax(0,1fr)]">
      <div className="[&_.fr-input-group]:mb-0!">
        <ComboboxRoot
          items={items}
          itemToStringLabel={(item: Post) => item.label}
          onValueChange={(post: Post | null) => post && setPostId(post.id)}
          value={posts.find(({ id }) => id === postId) ?? null}
        >
          <ComboboxInput label="Poste" placeholder="Rechercher un poste" />
          <ComboboxContent>
            <ComboboxEmpty>Aucun poste ne correspond à la recherche</ComboboxEmpty>
            <ComboboxList>
              {(group: (typeof items)[number]) => (
                <Combobox.Group items={group.items} key={group.value}>
                  {grouped && (
                    <Combobox.GroupLabel className="fr-px-3v fr-pt-3v fr-pb-1v sticky top-0 z-1 bg-[canvas] text-xs font-bold text-(--text-mention-grey)">
                      {group.value}
                    </Combobox.GroupLabel>
                  )}
                  <Combobox.Collection>
                    {(item: Post) => {
                      const count = activeCountOf(item.id);
                      return (
                        <ComboboxItem
                          className={clsx(
                            'flex items-center justify-between gap-4 text-sm!',
                            count === 0 && 'text-(--text-mention-grey)',
                          )}
                          key={item.id}
                          value={item}
                        >
                          <span>{grouped ? item.shortLabel : item.label}</span>
                          {count > 0 && (
                            <span className={clsx(COUNT, COUNT_COLORS.ACTIVE)}>
                              {count} {count > 1 ? 'actives' : 'active'}
                            </span>
                          )}
                        </ComboboxItem>
                      );
                    }}
                  </Combobox.Collection>
                </Combobox.Group>
              )}
            </ComboboxList>
          </ComboboxContent>
        </ComboboxRoot>
      </div>
      <StateTabs applications={ofPost(postId)} onChange={setState} value={state} />
      <nav aria-label="Postes" className="mt-4 flex flex-col gap-3 self-start">
        {props.groups.map((group) => {
          const appliedOfGroup = group.posts.filter(({ id }) => ofPost(id).length > 0);
          if (appliedOfGroup.length === 0) return null;
          return (
            <div key={group.label}>
              {grouped && <h3 className={SECTION_TITLE}>{group.label}</h3>}
              <ul className="fr-raw-list">
                {appliedOfGroup.map((post) => (
                  <li key={post.id}>
                    <button
                      aria-current={post.id === postId}
                      className={clsx(
                        'flex w-full justify-between gap-2 px-2 py-1.5 text-left text-sm',
                        post.id === postId && 'bg-(--background-action-low-blue-france) font-bold',
                      )}
                      onClick={() => setPostId(post.id)}
                      type="button"
                    >
                      <span>{post.label}</span>
                      <span className="shrink-0">{activeCountOf(post.id)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="self-start">
        <ApplicationsTable applications={shown} state={state} />
      </div>
    </div>
  );
}

/** every case one under the other, for the product owner to see them all without a control */
const CASES: { callType: CallType; title: string; withApplications: boolean }[] = [
  {
    callType: 'GENERAL',
    title: "Appel général : chefs de cour d'appel et de tribunal judiciaire",
    withApplications: true,
  },
  {
    callType: 'SPECIFIC',
    title: 'Appel spécifique : quelques juridictions, groupées par fonction',
    withApplications: true,
  },
  {
    callType: 'CCASS',
    title: 'Appel de la Cour de cassation : ses postes, profilés compris',
    withApplications: true,
  },
  { callType: 'SINGLE_POST', title: 'Appel à un seul poste : ni champ ni liste', withApplications: true },
  { callType: 'GENERAL', title: "Appel qui n'a reçu aucune candidature", withApplications: false },
];

function ReceivedApplicationsStory() {
  const [openedId, setOpenedId] = useState<string | null>(null);
  return (
    <StoryQueryClient>
      <ToastProvider>
        <OpenApplicationContext value={setOpenedId}>
          <div className="flex flex-col gap-10">
            {CASES.map((example) => {
              const groups = GROUPS[example.callType];
              const applications = example.withApplications ? applicationsOf(groups) : [];
              return (
                <div className="flex flex-col gap-3" key={example.title}>
                  <p className="fr-mb-0 text-sm font-bold text-(--text-mention-grey)">{example.title}</p>
                  <section className="flex flex-col gap-4 border border-solid border-(--border-default-grey) p-6">
                    <h2 className="fr-h6 fr-mb-0">
                      Candidatures reçues ({applications.filter(({ state }) => state === 'ACTIVE').length})
                    </h2>
                    <ReceivedApplications applications={applications} groups={groups} />
                  </section>
                </div>
              );
            })}
          </div>
        </OpenApplicationContext>
        <ApplicationSidePanel applicationId={openedId} callId="call-1" onClose={() => setOpenedId(null)} />
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  beforeEach: ({ msw }) => {
    // the same post in several cases holds the same applications: the first found answers
    const applications = CALL_TYPES.flatMap((callType) => applicationsOf(GROUPS[callType]));
    msw.use(
      http.get('*/api/calls-for-applications/v1/:callId/applications/:applicationId', ({ params }) => {
        const application = applications.find((candidate) => idOf(candidate) === params.applicationId);
        return application
          ? HttpResponse.json<FoundApplicationDto>(foundApplicationOf(application))
          : new HttpResponse(null, { status: 404 });
      }),
      http.get(
        '*/api/calls-for-applications/v1/:callId/applications/:applicationId/attachment',
        () => new HttpResponse('%PDF-1.4', { headers: { 'Content-Type': 'application/pdf' } }),
      ),
    );
  },
  component: ReceivedApplicationsStory,
  parameters: { layout: 'padded' },
  title: 'Temporaire/ReceivedApplications',
} satisfies Meta<typeof ReceivedApplicationsStory>;

export default meta;

export const AllCases: StoryObj<typeof meta> = {};
