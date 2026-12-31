import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { FormationEnum } from '@/shared/enums/formation.enum';
import { sgAuthHandlers } from '@/shared/storybook/msw.handlers';
import { sessionMembres, sessionPropositions } from '@/shared/storybook/session-propositions.fixtures';
import { makeSessionHandlers, type SessionDataset } from '@/shared/storybook/session.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionIssues } from '@/test-utils/factories/session-issues.factory';

import { MissingEvaluationsTable } from './MissingEvaluationsTable';

const sessions: Record<string, SessionDataset> = {
  empty: {
    propositions: sessionPropositions.map((proposition) => ({ ...proposition, missingEvaluation: false })),
  },
  few: {
    membres: sessionMembres,
    propositions: sessionPropositions.map((proposition, index) => ({
      ...proposition,
      missingEvaluation: index % 2 === 0,
      missingEvaluationComment: index === 0 ? 'Relance envoyée à la cour d’appel le 2 juin' : null,
    })),
  },
};

const missingEvaluationHandlers = [
  http.patch(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/missing-evaluation',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.put(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/missing-evaluation/comment',
    () => new HttpResponse(null, { status: 204 }),
  ),
];

function MissingEvaluationsTableStory(props: { canManage: boolean; sessionId: string }) {
  return (
    <StoryQueryClient key={`${props.canManage}-${props.sessionId}`}>
      <ToastProvider>
        <ConfirmModalProvider>
          <MissingEvaluationsTable
            canManage={props.canManage}
            filtersSlot={null}
            formation={FormationEnum.SIEGE}
            issues={makeSessionIssues(FormationEnum.SIEGE)}
            sessionId={props.sessionId}
            toolbarSlot={null}
          />
        </ConfirmModalProvider>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  title: 'Session/GDS/MissingEvaluationsTable',
  component: MissingEvaluationsTableStory,
  parameters: { layout: 'padded' },
  argTypes: { sessionId: { control: 'inline-radio', options: Object.keys(sessions) } },
  args: { canManage: true, sessionId: 'few' },
  beforeEach: ({ msw }) => {
    msw.use(...missingEvaluationHandlers, ...sgAuthHandlers, ...makeSessionHandlers(sessions));
  },
} satisfies Meta<typeof MissingEvaluationsTableStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
