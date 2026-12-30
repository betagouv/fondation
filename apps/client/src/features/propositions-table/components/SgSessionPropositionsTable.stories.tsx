import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { FormationEnum } from '@/shared/enums/formation.enum';
import { observationsBatchHandlers, sgAuthHandlers } from '@/shared/storybook/msw.handlers';
import { sessionMembres, sessionPropositions } from '@/shared/storybook/session-propositions.fixtures';
import { makeSessionHandlers, type SessionDataset } from '@/shared/storybook/session.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';

import { SgSessionPropositionsTable } from './SgSessionPropositionsTable';

// a membre déporté on an unaffected proposition, which the bulk affectation skips
const DEPORTS = new Map([
  ['proposition-5', sessionMembres.map(({ firstName, id, lastName }) => ({ firstName, id, lastName }))],
]);

// as the API serves them to the Secrétariat général: a proposition editable until it is locked,
// never a rapporteur déporté nor a membre déporté affected
const sgSessionPropositions = sessionPropositions.map((proposition) => {
  const canUpdate = proposition.content.lockedReason === null;
  const membresDeportes = DEPORTS.get(proposition.id) ?? proposition.membresDeportes;
  return {
    ...proposition,
    canUpdate,
    membresDeportes,
    nonAffectableMembres: membresDeportes.map(({ id }) => ({ id, reason: 'DEPORTE' as const })),
    nonDeportableMembres: canUpdate
      ? proposition.rapporteurs.map(({ id }) => ({ id, reason: 'RAPPORTEUR' as const }))
      : [],
  };
});

const sessions: Record<string, SessionDataset> = {
  draft: {
    membres: sessionMembres,
    ordreDuJourEligiblePropositionIds: sessionPropositions
      .filter(({ content }) => content.status.value !== 'DSJ_RESTITUE')
      .map(({ id }) => id),
    propositions: sgSessionPropositions,
  },
  published: {
    affectationHistory: {
      lastPublished: {
        at: '2026-06-02T09:00:00.000Z',
        by: { id: 'user-sg', name: 'Claire Mercier' },
        version: 2,
      },
      pending: null,
      status: 'PUBLISHED',
    },
    membres: sessionMembres,
    propositions: sgSessionPropositions,
  },
  empty: { propositions: [] },
};

const bulkActionHandlers = [
  http.post(
    '*/api/sessions/v2/:sessionId/propositions/rapporteurs',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.put(
    '*/api/sessions/v2/:sessionId/propositions/outcome',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.put(
    '*/api/sessions/v2/:sessionId/propositions/priorities',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.put(
    '*/api/sessions/v2/:sessionId/propositions/membres-deportes',
    () => new HttpResponse(null, { status: 204 }),
  ),
];

function SgSessionPropositionsTableStory(props: {
  canManage: boolean;
  formation: FormationEnum;
  sessionId: string;
}) {
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);
  const [headerSlot, setHeaderSlot] = useState<HTMLDivElement | null>(null);
  const [toolbarSlot, setToolbarSlot] = useState<HTMLDivElement | null>(null);

  return (
    <StoryQueryClient key={`${props.canManage}-${props.formation}-${props.sessionId}`}>
      <ToastProvider>
        <ConfirmModalProvider>
          <div className="fr-container fr-py-4v">
            <div className="fr-mb-4v" ref={setHeaderSlot} />
            <div className="fr-mb-4v min-h-10" ref={setFiltersSlot} />
            <div className="fr-mb-4v min-h-10" ref={setToolbarSlot} />

            <SgSessionPropositionsTable
              canManage={props.canManage}
              filtersSlot={filtersSlot}
              formation={props.formation}
              headerSlot={headerSlot}
              outcomes={makeSessionOutcomes(props.formation)}
              sessionId={props.sessionId}
              toolbarSlot={toolbarSlot}
            />
          </div>
        </ConfirmModalProvider>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  args: { canManage: true, formation: FormationEnum.SIEGE, sessionId: 'draft' },
  argTypes: {
    formation: { control: 'inline-radio', options: Object.values(FormationEnum) },
    sessionId: { control: 'inline-radio', options: Object.keys(sessions) },
  },
  beforeEach: ({ msw }) => {
    msw.use(
      ...bulkActionHandlers,
      ...observationsBatchHandlers,
      ...sgAuthHandlers,
      ...makeSessionHandlers(sessions),
    );
  },
  component: SgSessionPropositionsTableStory,
  parameters: {
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/gds/session/draft'] },
  },
  title: 'Session/GDS/SgSessionFilesTable',
} satisfies Meta<typeof SgSessionPropositionsTableStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
