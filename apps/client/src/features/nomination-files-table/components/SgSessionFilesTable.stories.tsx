import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { FormationEnum } from '@/shared/enums/formation.enum';
import { observationsBatchHandlers, sgAuthHandlers } from '@/shared/storybook/msw.handlers';
import { sessionFiles, sessionMembres } from '@/shared/storybook/session-files.fixtures';
import { makeSessionHandlers, type SessionDataset } from '@/shared/storybook/session.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';

import { SgSessionFilesTable } from './SgSessionFilesTable';

// a membre déporté on an unaffected file, which the bulk affectation skips
const DEPORTS = new Map([
  ['dossier-5', sessionMembres.map(({ firstName, id, lastName }) => ({ firstName, id, lastName }))],
]);

// as the API serves them to the Secrétariat général: a file editable until it is locked,
// never a rapporteur déporté nor a membre déporté affected
const sgSessionFiles = sessionFiles.map((file) => {
  const canUpdate = file.content.lockedReason === null;
  const membresDeportes = DEPORTS.get(file.id) ?? file.membresDeportes;
  return {
    ...file,
    canUpdate,
    membresDeportes,
    nonAffectableMembres: membresDeportes.map(({ id }) => ({ id, reason: 'DEPORTE' as const })),
    nonDeportableMembres: canUpdate
      ? file.rapporteurs.map(({ id }) => ({ id, reason: 'RAPPORTEUR' as const }))
      : [],
  };
});

const sessions: Record<string, SessionDataset> = {
  draft: {
    files: sgSessionFiles,
    membres: sessionMembres,
    ordreDuJourEligiblePropositionIds: sessionFiles
      .filter(({ content }) => content.status.value !== 'DSJ_RESTITUE')
      .map(({ id }) => id),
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
    files: sgSessionFiles,
    membres: sessionMembres,
  },
  empty: { files: [] },
};

const bulkActionHandlers = [
  http.post('*/api/sessions/v2/:sessionId/files/rapporteurs', () => new HttpResponse(null, { status: 204 })),
  http.put('*/api/sessions/v2/:sessionId/files/outcome', () => new HttpResponse(null, { status: 204 })),
  http.put('*/api/sessions/v2/:sessionId/files/priorities', () => new HttpResponse(null, { status: 204 })),
  http.put(
    '*/api/sessions/v2/:sessionId/files/membres-deportes',
    () => new HttpResponse(null, { status: 204 }),
  ),
];

function SgSessionFilesTableStory(props: {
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

            <SgSessionFilesTable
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
  component: SgSessionFilesTableStory,
  parameters: {
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/gds/session/draft'] },
  },
  title: 'Session/GDS/SgSessionFilesTable',
} satisfies Meta<typeof SgSessionFilesTableStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
