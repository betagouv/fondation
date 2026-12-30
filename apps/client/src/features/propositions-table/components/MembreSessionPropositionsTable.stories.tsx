import type { Meta, StoryObj } from '@storybook/react-vite';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { FormationEnum } from '@/shared/enums/formation.enum';
import { authHandlers } from '@/shared/storybook/msw.handlers';
import { sessionMembreRapports, sessionPropositions } from '@/shared/storybook/session-propositions.fixtures';
import { makeSessionHandlers, type SessionDataset } from '@/shared/storybook/session.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';

import { MembreSessionPropositionsTable } from './MembreSessionPropositionsTable';

const sessions: Record<string, SessionDataset> = {
  'with-rapports': { membreRapports: sessionMembreRapports, propositions: sessionPropositions },
  'without-rapport': { propositions: sessionPropositions },
  empty: { propositions: [] },
};

function MembreSessionPropositionsTableStory(props: { formation: FormationEnum; sessionId: string }) {
  return (
    <StoryQueryClient key={`${props.formation}-${props.sessionId}`}>
      <ToastProvider>
        <ConfirmModalProvider>
          <div className="fr-container fr-py-4v">
            <MembreSessionPropositionsTable
              formation={props.formation}
              outcomes={makeSessionOutcomes(props.formation)}
              sessionId={props.sessionId}
            />
          </div>
        </ConfirmModalProvider>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  args: { formation: FormationEnum.SIEGE, sessionId: 'with-rapports' },
  argTypes: {
    formation: { control: 'inline-radio', options: Object.values(FormationEnum) },
    sessionId: { control: 'inline-radio', options: Object.keys(sessions) },
  },
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers, ...makeSessionHandlers(sessions));
  },
  component: MembreSessionPropositionsTableStory,
  parameters: {
    layout: 'fullscreen',
    router: {
      initialEntries: ['/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/with-rapports'],
    },
  },
  title: 'Session/GDS/MembreSessionFilesTable',
} satisfies Meta<typeof MembreSessionPropositionsTableStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
