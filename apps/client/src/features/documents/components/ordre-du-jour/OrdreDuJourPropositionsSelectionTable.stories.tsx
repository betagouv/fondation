import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { FormationEnum } from '@/shared/enums/formation.enum';
import { sgAuthHandlers } from '@/shared/storybook/msw.handlers';
import { sessionMembres, sessionPropositions } from '@/shared/storybook/session-propositions.fixtures';
import { makeSessionHandlers, type SessionDataset } from '@/shared/storybook/session.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';

import { OrdreDuJourPropositionsSelectionTable } from './OrdreDuJourPropositionsSelectionTable';

const propositionRestitueeIds = sessionPropositions
  .filter(({ content }) => content.status.value === 'DSJ_RESTITUE')
  .map(({ id }) => id);

const sessions: Record<string, SessionDataset> = {
  draft: {
    membres: sessionMembres,
    ordreDuJourEligiblePropositionIds: sessionPropositions
      .filter(({ id }) => !propositionRestitueeIds.includes(id))
      .map(({ id }) => id),
    propositions: sessionPropositions,
  },
  'eligibility-unavailable': {
    isOrdreDuJourEligibilityUnavailable: true,
    membres: sessionMembres,
    propositions: sessionPropositions,
  },
  'every-ineligibility': {
    membres: sessionMembres,
    ordreDuJourIneligiblePropositions: [
      { id: 'proposition-2', reason: 'RESTITUE' },
      { id: 'proposition-4', reason: 'UNIDENTIFIED' },
    ],
    propositions: sessionPropositions,
  },
};

function OrdreDuJourPropositionsSelectionTableStory(props: { formation: FormationEnum; sessionId: string }) {
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

  return (
    <StoryQueryClient key={`${props.formation}-${props.sessionId}`}>
      <ToastProvider>
        <div className="fr-container fr-py-4v">
          <div className="fr-mb-8v flex justify-end" ref={setActionsSlot} />

          <OrdreDuJourPropositionsSelectionTable
            actionsSlot={actionsSlot}
            cancelLabel="Retour"
            formation={props.formation}
            onCancel={() => {}}
            onSubmit={() => {}}
            outcomes={makeSessionOutcomes(props.formation)}
            renderSubmitLabel={(count) =>
              count === 0 ? 'En attente de sélection' : "Générer l'ordre du jour"
            }
            sessionId={props.sessionId}
          />
        </div>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  argTypes: {
    formation: { control: 'inline-radio', options: Object.values(FormationEnum) },
    sessionId: { control: 'inline-radio', options: Object.keys(sessions) },
  },
  args: { formation: FormationEnum.SIEGE, sessionId: 'draft' },
  beforeEach: ({ msw }) => {
    msw.use(...sgAuthHandlers, ...makeSessionHandlers(sessions));
  },
  component: OrdreDuJourPropositionsSelectionTableStory,
  parameters: {
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/gds/session/draft/ordre-du-jour'] },
  },
  title: 'Session/GDS/OrdreDuJourPropositionsSelectionTable',
} satisfies Meta<typeof OrdreDuJourPropositionsSelectionTableStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
