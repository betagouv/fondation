import Button from '@codegouvfr/react-dsfr/Button';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { generatePath } from 'react-router';

import { IssuePropositionCommentModalProvider } from '../../issue-proposition/IssuePropositionCommentModalProvider';
import { PropositionTargetPosteProvider } from '../../targeted-poste/PropositionTargetPosteProvider';
import { SIDE_PANEL_ID, useSidePanel } from '../context/side-panel.context';
import { SidePanelProvider } from '../context/SidePanelProvider';
import { ObservationsModalProvider } from '@/features/observations/context/ObservationsModalProvider';
import { PropositionsTableProvider } from '@/features/propositions-table/context/PropositionsTableProvider';
import { AddPropositionAttachmentModalProvider } from '@/features/transparence/components/proposition-attachments/context/AddPropositionAttachmentModalProvider';
import { ArchiveBannerPortal } from '@/shared/components/banners';
import { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';
import type { ObservationFollowUpEnum } from '@/shared/enums/observation-follow-up.enum';
import { PropositionLockEnum } from '@/shared/enums/proposition-lock.enum';
import { PageStory } from '@/shared/storybook/PageStory';
import { useSeededPropositions } from '@/shared/storybook/seeded-propositions';
import { STORY_AUTHORS, STORY_USERS, STORY_VIEWS, type StoryView } from '@/shared/storybook/story-users';
import { makeSynthese } from '@/shared/storybook/synthese.fixtures';
import { makeSessionIssues } from '@/test-utils/factories/session-issues.factory';
import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';
import { ROUTE_PATHS, SIDE_PANEL_PROPOSITION_PARAM } from '@/utils/route-path.utils';
import type {
  CreateObservationResponseDto,
  DetailedSyntheseDto,
  FoundPriorFollowUpsDto,
  ListedPropositionAttachmentDto,
  ListedSyntheseReadersDto,
  ListedObservationsAttachmentsDto,
  ListObservationsResponseDto,
  PaginatedMembreListItemDto,
  UpdatedMembresDeportesDto,
  UpdateMembresDeportesDto,
  SearchMagistratsResponseDto,
  UpdateObservationDto,
} from '@api/types';
import type { FoundMagistrat } from '@queries/magistrats.queries';
import { sessionKeys, type SessionProposition } from '@queries/nomination-sessions.queries';
import type { Observation } from '@queries/observations.queries';

import { MagistratSidePanel } from './MagistratSidePanel';

const SESSION_ID = 'session-1';

const PATHS = {
  membre: ROUTE_PATHS.TRANSPARENCES.DETAIL_SESSION_GDS,
  sg: ROUTE_PATHS.SG.GDS.SESSION_ID,
} satisfies Record<StoryView, string>;

const NONE = 'none';

const LOCKED_REASONS = [NONE, ...Object.values(PropositionLockEnum)] as const;
const AUDITIONS = [NONE, 'missing', 'scheduled'] as const;
const ISSUES = [NONE, ...Object.values(IssuePropositionEnum)] as const;
const SYNTHESES = [NONE, 'readable', 'unavailable'] as const;

type SidePanelArgs = {
  audition: (typeof AUDITIONS)[number];
  hasAttachments: boolean;
  hasMembresDeportes: boolean;
  hasObservantsAnnonces: boolean;
  hasObservations: boolean;
  isImpersonated: boolean;
  issue: (typeof ISSUES)[number];
  lockedReason: (typeof LOCKED_REASONS)[number];
  missingEvaluation: boolean;
  priorFollowUpComment: string;
  priorFollowUps: ObservationFollowUpEnum[];
  synthese: (typeof SYNTHESES)[number];
  view: StoryView;
};

// the order the API serves them in
const PRIOR_FOLLOW_UPS: ObservationFollowUpEnum[] = ['REFERENCE', 'ALERT', 'INTERESTING'];

const PENDING_ISSUES = new Set<IssuePropositionEnum>(['SURSIS_A_STATUER', 'ATTENTE_COMPLEMENT_DSJ']);

const RAPPORTEURS = [
  { firstName: 'Rachel', id: 'user-2', lastName: 'Bernard' },
  { firstName: 'Antoine', id: 'user-3', lastName: 'Roche' },
];

const { membre } = STORY_USERS;
const READER = { firstName: membre.firstName, id: membre.id, lastName: membre.lastName };

const MEMBRES: PaginatedMembreListItemDto['items'] = [
  { ...READER, excludedJuridictions: [], formation: { id: 'SIEGE', label: 'Siège' }, status: 'ACTIVE' },
  ...RAPPORTEURS.map((rapporteur) => ({
    ...rapporteur,
    excludedJuridictions: [],
    formation: { id: 'SIEGE' as const, label: 'Siège' },
    status: 'ACTIVE' as const,
  })),
];

const ATTACHMENTS: ListedPropositionAttachmentDto['items'] = [
  {
    addedAt: '2026-09-18T08:30:00.000Z',
    addedBy: STORY_AUTHORS.sg,
    id: 'attachment-1',
    name: 'fiche-de-poste-ca-paris.pdf',
    size: 248_900,
    type: 'FICHE_DE_JURIDICTION',
  },
  {
    addedAt: '2026-09-19T10:15:00.000Z',
    addedBy: STORY_AUTHORS.sg,
    id: 'attachment-2',
    name: 'note-d-intention-durand.pdf',
    size: 51_200,
    type: 'NOTE_INTENTION',
  },
];

type ObservationMagistrat = NonNullable<Observation['magistrat']>;

const MARTIN: ObservationMagistrat = {
  currentPoste: 'Juge au tribunal judiciaire de Nantes',
  firstName: 'Léa',
  id: 'magistrat-martin',
  lastName: 'Martin',
  name: 'MARTIN Léa',
};

const BENALI: ObservationMagistrat = {
  currentPoste: 'Vice-procureur au tribunal judiciaire de Marseille',
  firstName: 'Karim',
  id: 'magistrat-benali',
  lastName: 'Benali',
  name: 'BENALI Karim',
};

const FOUND_MAGISTRATS: FoundMagistrat[] = [
  {
    ...MARTIN,
    currentPoste: {
      fonction: { id: 'J', label: 'Juge' },
      juridiction: { id: 'TJ  NANTES', label: 'Tribunal judiciaire de Nantes' },
    },
    grade: 'G2',
    gradeAndJuridiction: 'G2 - TJ NANTES',
    status: 'ACTIVE',
    usedName: null,
  },
  {
    ...BENALI,
    currentPoste: {
      fonction: { id: 'VPR', label: 'Vice-procureur de la République' },
      juridiction: { id: 'TJ  MARSEILLE', label: 'Tribunal judiciaire de Marseille' },
    },
    grade: 'G1',
    gradeAndJuridiction: 'G1 - TJ MARSEILLE',
    status: 'ACTIVE',
    usedName: null,
  },
];

const RECEIVED_ON = { day: 21, month: 9, year: 2026 };

type MagistratObservation = Observation & { magistrat: ObservationMagistrat };

function makeObservation(
  props: Pick<MagistratObservation, 'attachments' | 'description' | 'followUp' | 'id' | 'magistrat'> &
    Partial<Pick<MagistratObservation, 'relatedPropositions'>>,
): MagistratObservation {
  const relatedPropositions = props.relatedPropositions ?? [];

  return {
    ...props,
    audition: null,
    createdAt: '2026-09-22',
    createdBy: { firstName: 'Sophie', id: STORY_USERS.sg.id, lastName: 'Bernard' },
    dateReception: '2026-09-21',
    observantObservationsCount: relatedPropositions.length + 1,
    relatedPropositions,
  };
}

const OBSERVATIONS = [
  makeObservation({
    attachments: [
      {
        addedAt: '2026-09-22T08:30:00.000Z',
        addedBy: STORY_AUTHORS.sg,
        id: 'observation-file-1',
        name: 'observation-martin.pdf',
        size: 120_000,
      },
    ],
    description: 'Le magistrat souligne plusieurs points de vigilance sur la proposition.',
    followUp: 'ALERT',
    id: 'observation-1',
    magistrat: MARTIN,
    relatedPropositions: [
      {
        magistratName: 'HARENDT Anna',
        number: 12,
        observationId: 'observation-12',
        propositionId: 'proposition-12',
      },
      {
        magistratName: 'BOURDIEU Pierre',
        number: null,
        observationId: 'observation-unnumbered',
        propositionId: 'proposition-unnumbered',
      },
    ],
  }),
  makeObservation({
    attachments: [],
    description: '',
    followUp: null,
    id: 'observation-2',
    magistrat: BENALI,
  }),
];

const PERSONAL_CONTENT = {
  impersonated: {
    memo: { visibility: 'PRIVATE' },
    synthese: { canRead: false, visibility: 'PRIVATE' },
  },
  membre: {
    memo: { value: null, visibility: 'VISIBLE' },
    synthese: { canRead: true, visibility: 'VISIBLE' },
  },
  sg: {
    memo: null,
    synthese: { canRead: true, visibility: null },
  },
} as const;

function makeProposition(args: SidePanelArgs): SessionProposition {
  const isSg = args.view === 'sg';
  const personalContent = PERSONAL_CONTENT[args.isImpersonated ? 'impersonated' : args.view];
  const lockedReason = args.lockedReason === NONE ? null : args.lockedReason;
  const isRestitue = lockedReason === 'RESTITUE';

  const chosenIssue = args.issue === NONE ? null : args.issue;
  // a validated procès-verbal only acts final issues, so a proposition restituée never holds a pending one
  const issue =
    isRestitue && (!chosenIssue || PENDING_ISSUES.has(chosenIssue))
      ? 'AVIS_CONFORME_OU_FAVORABLE'
      : chosenIssue;

  const id = ['proposition', ...Object.values(args)].join('-');

  const isAuditionedPoste = args.audition !== NONE;
  const canUpdate = isSg && lockedReason === null;

  return makeSessionProposition({
    auditionDate: args.audition === 'scheduled' ? { day: 17, month: 11, year: 2026 } : null,
    auditionRequired: isAuditionedPoste,
    // the membres are not told who wanted the audition
    auditionRequirement: isSg && isAuditionedPoste ? 'POSTE' : null,
    auditionTime: args.audition === 'scheduled' ? { hours: 14, minutes: 30, seconds: 0 } : null,
    canScheduleAudition: lockedReason !== 'ARCHIVED_SESSION' && (issue === null || PENDING_ISSUES.has(issue)),
    canUpdate,
    comment: 'Candidature soutenue par la cheffe de cour, à rapprocher du profil attendu.',
    content: {
      datePriseDeFonctionPosteActuel: { day: 1, month: 9, year: 2021 },
      detectedMagistratId: 'magistrat-durand',
      grade: 'II',
      gradeCible: 'I',
      historique:
        '- Juge au TJ de LYON depuis le 01/09/2018 - Vice-présidente au TJ de LYON depuis le 01/09/2021 - Chargée de la coordination du pôle famille depuis le 01/01/2024',
      issue: issue && {
        comment:
          isSg && issue === 'AVIS_NON_CONFORME_OU_DEFAVORABLE'
            ? 'Le profil ne correspond pas au poste.'
            : null,
        value: issue,
      },
      juridictions: {
        current: { id: 'TJ  LYON', label: 'Tribunal judiciaire de Lyon' },
        targeted: { id: 'CA  PARIS', label: "Cour d'appel de Paris" },
      },
      lockedReason,
      nomMagistrat: 'DURAND Camille',
      numeroDeProposition: 12,
      // the DSJ announces observants in its LODAM file: one of them has no observation recorded yet
      observantsAnnonces: args.hasObservantsAnnonces ? [MARTIN.name, 'ROY Anne'] : null,
      posteActuel: 'Vice-présidente au tribunal judiciaire de LYON',
      posteCible: 'Conseillère à la cour d’appel de PARIS',
      rang: '(12 sur 45)',
      status: isRestitue
        ? { dates: [{ day: 5, month: 10, year: 2026 }], value: 'DSJ_RESTITUE' }
        : { dates: [], value: 'A_RESTITUER' },
    },
    excludedJuridictionConflicts: [],
    expectedRapporteursCount: isAuditionedPoste ? 2 : null,
    hasAttachment: args.hasAttachments,
    id,
    isArchived: lockedReason === 'ARCHIVED_SESSION',
    juridictionSheetRequired: false,
    membresDeportes: args.hasMembresDeportes ? [READER] : [],
    memo: personalContent.memo,
    missingEvaluation: args.missingEvaluation,
    nonAffectableMembres: args.hasMembresDeportes ? [{ id: READER.id, reason: 'DEPORTE' }] : [],
    nonDeportableMembres: canUpdate ? RAPPORTEURS.map(({ id }) => ({ id, reason: 'RAPPORTEUR' })) : [],
    observations: args.hasObservations
      ? OBSERVATIONS.map(({ description, followUp, id, magistrat }) => ({
          audition: null,
          date: RECEIVED_ON,
          followUp,
          hasDescription: !!description,
          hasUserComment: false,
          id,
          magistrat: { id: magistrat.id, name: magistrat.name },
        }))
      : [],
    priorities: ['ETOILE'],
    rapporteurs: RAPPORTEURS,
    synthese: args.synthese === NONE ? null : { ...personalContent.synthese, canWrite: isSg, id },
  });
}

// msw handlers are set once while the data changes with the controls: the story fills these stores,
// keyed by proposition, before the panel asks for them
const attachmentsByProposition = new Map<string, ListedPropositionAttachmentDto['items']>();
const canManageAttachmentsByProposition = new Map<string, boolean>();
const observationsByProposition = new Map<string, Observation[]>();

async function readObservationForm(request: Request) {
  const data = await request.formData();
  const form = JSON.parse(await (data.get('form') as Blob).text()) as UpdateObservationDto['form'];
  const files = data
    .getAll('files')
    .filter((file): file is File => file instanceof File)
    .map((file) => ({
      addedAt: new Date().toISOString(),
      addedBy: STORY_AUTHORS.sg,
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
    }));

  return { detachedFileIds: [form.detachFileIds ?? []].flat(), files, form };
}

const magistratOf = (id: string) => [MARTIN, BENALI].find((magistrat) => magistrat.id === id);

const noContent = () => new HttpResponse(null, { status: 204 });

const handlers = [
  http.get('*/api/membres/v1', () =>
    HttpResponse.json<PaginatedMembreListItemDto>({
      currentPageIndex: 1,
      items: MEMBRES,
      totalCount: MEMBRES.length,
    }),
  ),
  http.post('*/api/sessions/v2/:sessionId/propositions/rapporteurs', noContent),
  http.put(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/membres-deportes',
    async ({ request }) => {
      const { membreIds } = (await request.json()) as UpdateMembresDeportesDto;

      return HttpResponse.json<UpdatedMembresDeportesDto>({
        membresDeportes: MEMBRES.filter(({ id }) => membreIds.includes(id)).map(
          ({ firstName, id, lastName }) => ({
            firstName,
            id,
            lastName,
          }),
        ),
      });
    },
  ),
  http.put('*/api/sessions/v2/:sessionId/propositions/priorities', noContent),

  http.get('*/api/sessions/v2/:sessionId/propositions/:propositionId/synthese/readers', () =>
    HttpResponse.json<ListedSyntheseReadersDto>({
      items: MEMBRES.map(({ firstName, id, lastName }) => ({
        displayedRole: { id: 'MEMBRE_SIEGE' as const, label: 'Membre du siège' },
        firstName,
        id,
        lastName,
      })),
    }),
  ),
  http.put('*/api/sessions/v2/:sessionId/propositions/:propositionId/synthese/readers', noContent),

  http.get('*/api/sessions/v2/:sessionId/propositions/:propositionId/attachments', ({ params }) => {
    return HttpResponse.json<ListedPropositionAttachmentDto>({
      canManageAttachments: !!canManageAttachmentsByProposition.get(String(params.propositionId)),
      items: attachmentsByProposition.get(String(params.propositionId)) ?? [],
    });
  }),
  http.put(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/attachments',
    async ({ params, request }) => {
      const propositionId = String(params.propositionId);
      const formData = await request.formData();
      const { type } = JSON.parse(await (formData.get('form') as Blob).text());
      const uploaded = formData
        .getAll('files')
        .filter((file): file is File => file instanceof File)
        .map((file) => ({
          addedAt: new Date().toISOString(),
          addedBy: STORY_AUTHORS.sg,
          id: crypto.randomUUID(),
          name: file.name,
          size: file.size,
          type,
        }));

      attachmentsByProposition.set(propositionId, [
        ...(attachmentsByProposition.get(propositionId) ?? []),
        ...uploaded,
      ]);
      return noContent();
    },
  ),
  http.delete(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/attachments/:fileId',
    ({ params }) => {
      const propositionId = String(params.propositionId);
      attachmentsByProposition.set(
        propositionId,
        (attachmentsByProposition.get(propositionId) ?? []).filter(({ id }) => id !== params.fileId),
      );
      return noContent();
    },
  ),

  http.get('*/api/magistrats/v1', ({ request }) => {
    const search = new URL(request.url).searchParams.get('search')?.toLowerCase() ?? '';
    const items = FOUND_MAGISTRATS.filter(({ name }) => name.toLowerCase().includes(search));

    return HttpResponse.json<SearchMagistratsResponseDto>({
      currentPageIndex: 0,
      items,
      totalCount: items.length,
    });
  }),
  http.get('*/api/sessions/v2/:sessionId/observations/attachments', () =>
    HttpResponse.json<ListedObservationsAttachmentsDto>({ items: [] }),
  ),
  http.get('*/api/sessions/v2/:sessionId/propositions/:propositionId/observations', ({ params }) =>
    HttpResponse.json<ListObservationsResponseDto>({
      canManageAttachments: !!canManageAttachmentsByProposition.get(String(params.propositionId)),
      observations: observationsByProposition.get(String(params.propositionId)) ?? [],
    }),
  ),
  http.post(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/observations',
    async ({ params, request }) => {
      const propositionId = String(params.propositionId);
      const { files, form } = await readObservationForm(request);
      const observation: Observation = {
        ...makeObservation({
          attachments: files,
          description: form.description ?? '',
          followUp: null,
          id: crypto.randomUUID(),
          magistrat: magistratOf(form.magistratId) ?? MARTIN,
        }),
        dateReception: form.dateReception,
      };

      observationsByProposition.set(propositionId, [
        observation,
        ...(observationsByProposition.get(propositionId) ?? []),
      ]);
      return HttpResponse.json<CreateObservationResponseDto>({ id: observation.id }, { status: 201 });
    },
  ),
  http.patch(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId',
    async ({ params, request }) => {
      const propositionId = String(params.propositionId);
      const { detachedFileIds, files, form } = await readObservationForm(request);

      observationsByProposition.set(
        propositionId,
        (observationsByProposition.get(propositionId) ?? []).map((observation) =>
          observation.id === params.observationId
            ? {
                ...observation,
                attachments: observation.attachments
                  .filter(({ id }) => !detachedFileIds.includes(id))
                  .concat(files),
                dateReception: form.dateReception,
                description: form.description ?? '',
                magistrat: magistratOf(form.magistratId) ?? observation.magistrat,
              }
            : observation,
        ),
      );
      return noContent();
    },
  ),
  http.delete(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId',
    ({ params }) => {
      const propositionId = String(params.propositionId);
      observationsByProposition.set(
        propositionId,
        (observationsByProposition.get(propositionId) ?? []).filter(({ id }) => id !== params.observationId),
      );
      return noContent();
    },
  ),
];

// stands for the magistrat name of the table, absent from the story: the only way back once the panel is closed
function OpenSidePanelButton(props: { propositionId: string }) {
  const { isOpen, open } = useSidePanel();

  return (
    <div className="fr-container fr-py-8v">
      <Button disabled={isOpen} onClick={() => open(props.propositionId)}>
        Ouvrir le panneau
      </Button>
    </div>
  );
}

function SeededSidePanel(props: { proposition: SessionProposition }) {
  const propositions = useSeededPropositions({ propositions: [props.proposition], sessionId: SESSION_ID });

  return (
    <SidePanelProvider
      isFetching={false}
      onEndReached={() => {}}
      propositions={propositions}
      totalCount={propositions.length}
    >
      <OpenSidePanelButton propositionId={props.proposition.id} />
      <IssuePropositionCommentModalProvider>
        <PropositionTargetPosteProvider sessionId={SESSION_ID}>
          <AddPropositionAttachmentModalProvider>
            <MagistratSidePanel sessionId={SESSION_ID} />
          </AddPropositionAttachmentModalProvider>
        </PropositionTargetPosteProvider>
      </IssuePropositionCommentModalProvider>
    </SidePanelProvider>
  );
}

function MagistratSidePanelStory(controls: SidePanelArgs) {
  const args: SidePanelArgs = controls.isImpersonated ? { ...controls, view: 'membre' } : controls;
  const proposition = makeProposition(args);
  const isArchived = proposition.isArchived;

  if (!attachmentsByProposition.has(proposition.id))
    attachmentsByProposition.set(proposition.id, args.hasAttachments ? [...ATTACHMENTS] : []);
  canManageAttachmentsByProposition.set(
    proposition.id,
    args.view === 'sg' && !proposition.content.lockedReason,
  );
  if (!observationsByProposition.has(proposition.id))
    observationsByProposition.set(proposition.id, args.hasObservations ? [...OBSERVATIONS] : []);

  return (
    <PageStory
      key={proposition.id}
      location={generatePath(PATHS[args.view], { sessionId: SESSION_ID })}
      path={PATHS[args.view]}
      seed={(client) =>
        client.setQueryData(sessionKeys.listSessionPropositions({ sessionId: SESSION_ID }), {
          pageParams: [0],
          pages: [{ items: [proposition] }],
        })
      }
      view={args.view}
    >
      <NuqsTestingAdapter hasMemory searchParams={{ [SIDE_PANEL_PROPOSITION_PARAM]: proposition.id }}>
        <ArchiveBannerPortal isArchived={isArchived}>
          <PropositionsTableProvider
            canManage={args.view === 'sg' && !isArchived}
            formation="SIEGE"
            issues={makeSessionIssues('SIEGE')}
            sessionId={SESSION_ID}
          >
            <ObservationsModalProvider>
              <SeededSidePanel proposition={proposition} />
            </ObservationsModalProvider>
          </PropositionsTableProvider>
        </ArchiveBannerPortal>
      </NuqsTestingAdapter>
    </PageStory>
  );
}

const meta = {
  args: {
    audition: 'missing',
    hasAttachments: true,
    hasMembresDeportes: true,
    hasObservantsAnnonces: false,
    hasObservations: true,
    isImpersonated: false,
    issue: NONE,
    lockedReason: NONE,
    missingEvaluation: false,
    priorFollowUpComment: 'Absences répétées aux audiences de mise en état',
    priorFollowUps: ['REFERENCE', 'ALERT'],
    synthese: 'readable',
    view: 'sg',
  },
  argTypes: {
    audition: {
      control: 'inline-radio',
      description: 'missing and scheduled describe a poste that requires an audition, and 2 rapporteurs',
      options: AUDITIONS,
    },
    hasAttachments: { control: 'boolean' },
    hasMembresDeportes: {
      control: 'boolean',
      description: 'edited by the SG beside the issue, listed to a membre under the rapporteurs',
    },
    hasObservantsAnnonces: { control: 'boolean' },
    hasObservations: { control: 'boolean' },
    isImpersonated: {
      control: 'boolean',
      description:
        'an admin acting as the membre, in the membre view: the notes and the shared synthese stay private',
    },
    issue: {
      control: 'inline-radio',
      description: 'a final issue closes the audition scheduling, membres never see the comment',
      options: ISSUES,
    },
    lockedReason: {
      control: 'inline-radio',
      description:
        'a proposition restituée always holds a final issue: AVIS_CONFORME_OU_FAVORABLE stands in for a pending or no issue',
      options: LOCKED_REASONS,
    },
    missingEvaluation: { control: 'boolean' },
    priorFollowUpComment: {
      control: 'text',
      description: 'served with each ticked follow-up, none when empty',
    },
    priorFollowUps: {
      control: 'inline-check',
      description: 'served as ticked: the API sends them as listed here',
      options: PRIOR_FOLLOW_UPS,
    },
    synthese: {
      control: 'inline-radio',
      description: 'written by the SG and shared with the membre, unavailable when its loading fails',
      options: SYNTHESES,
    },
    view: { control: 'inline-radio', options: STORY_VIEWS },
  },
  beforeEach: ({ args, msw }) => {
    msw.use(
      ...handlers,
      http.get('*/api/sessions/v2/:sessionId/propositions/:propositionId/prior-follow-ups', () =>
        HttpResponse.json<FoundPriorFollowUpsDto>({
          followUps: args.priorFollowUps.map((value) => ({
            comments: args.priorFollowUpComment ? [args.priorFollowUpComment] : [],
            value,
          })),
        }),
      ),
      http.get('*/api/sessions/v2/:sessionId/propositions/:propositionId/synthese', () =>
        args.synthese === 'unavailable'
          ? new HttpResponse(null, { status: 503 })
          : HttpResponse.json<DetailedSyntheseDto>(
              makeSynthese({
                name: 'DURAND Camille',
                poste: 'Vice-présidente au tribunal judiciaire de LYON',
                synthese: { canWrite: args.view === 'sg', readers: [READER] },
                targetedPoste: 'Conseillère à la cour d’appel de PARIS',
              }),
            ),
      ),
    );
  },
  component: MagistratSidePanelStory,
  decorators: [
    (Story) => (
      <>
        {/* the utilities are imported important: an important rule only wins from an earlier layer */}
        <style>{`@layer base { @media (min-width: 48rem) { #${SIDE_PANEL_ID} { width: 56% !important; } } }`}</style>
        <Story />
      </>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  title: 'Features/MagistratSidePanel',
} satisfies Meta<typeof MagistratSidePanelStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
