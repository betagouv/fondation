import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { sgAuthHandlers } from '@/shared/storybook/msw.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import type { ListedSessionObservationsDto } from '@api/types';

import { SessionObservationsTable } from './SessionObservationsTable';

type Observations = ListedSessionObservationsDto['items'];

const DURAND = {
  currentPosition: 'Vice-présidente du tribunal judiciaire de LILLE',
  id: 'magistrat-1',
  name: 'DURAND Claire',
};

const OBSERVATIONS: Observations = [
  {
    canFollowUp: true,
    dateReception: { day: 4, month: 11, year: 2028 },
    followUp: 'ALERT',
    followUpComment: 'Propos à vérifier auprès du chef de juridiction',
    id: 'observation-1',
    nominationFile: {
      id: 'file-3',
      magistrat: { currentPosition: 'Juge TJ DOUAI', grade: 'II', id: 'magistrat-3', name: 'KOFFI Aminata' },
      number: 3,
      targeted: { grade: 'I', position: 'Vice-présidente TJ LILLE' },
    },
    observant: DURAND,
  },
  {
    canFollowUp: true,
    dateReception: { day: 2, month: 11, year: 2028 },
    followUp: null,
    followUpComment: null,
    id: 'observation-2',
    nominationFile: {
      id: 'file-7',
      // not detected in LOLFI: no link to a magistrat page
      magistrat: {
        currentPosition: 'Substitut du procureur TJ ARRAS',
        grade: 'II',
        id: null,
        name: 'MARTIN Paul',
      },
      number: 7,
      targeted: { grade: 'I', position: 'Procureur adjoint TJ LILLE' },
    },
    observant: DURAND,
  },
  {
    canFollowUp: true,
    dateReception: { day: 3, month: 11, year: 2028 },
    followUp: 'REFERENCE',
    followUpComment: null,
    id: 'observation-3',
    nominationFile: {
      id: 'file-3',
      magistrat: { currentPosition: 'Juge TJ DOUAI', grade: 'II', id: 'magistrat-3', name: 'KOFFI Aminata' },
      number: 3,
      targeted: { grade: 'I', position: 'Vice-présidente TJ LILLE' },
    },
    observant: {
      currentPosition: null,
      id: 'magistrat-2',
      name: 'DE LA ROCHEFOUCAULD-MONTMORENCY Marie-Hélène Bérénice',
    },
  },
];

const sessions: Record<string, Observations> = {
  // an archived session: no observation is followed up any more
  archived: OBSERVATIONS.map((observation) => ({ ...observation, canFollowUp: false })),
  blocs: OBSERVATIONS,
  empty: [],
};

const observationsHandlers = [
  http.get('*/api/sessions/v2/:sessionId/observations', ({ params }) => {
    const items = sessions[String(params.sessionId)] ?? [];
    return HttpResponse.json<ListedSessionObservationsDto>({
      currentPageIndex: 1,
      items,
      totalCount: items.length,
    });
  }),
  http.put(
    '*/api/sessions/v2/:sessionId/observations/follow-up',
    () => new HttpResponse(null, { status: 204 }),
  ),
];

function SessionObservationsTableStory(props: { sessionId: string }) {
  const [headerSlot, setHeaderSlot] = useState<HTMLDivElement | null>(null);

  return (
    <StoryQueryClient key={props.sessionId}>
      <ToastProvider>
        <ConfirmModalProvider>
          <div className="fr-mb-4v" ref={setHeaderSlot} />
          <SessionObservationsTable
            filtersSlot={null}
            headerSlot={headerSlot}
            onSelectingChange={() => {}}
            sessionId={props.sessionId}
            toolbarSlot={null}
          />
        </ConfirmModalProvider>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  args: { sessionId: 'blocs' },
  argTypes: { sessionId: { control: 'inline-radio', options: Object.keys(sessions) } },
  beforeEach: ({ msw }) => {
    msw.use(...sgAuthHandlers, ...observationsHandlers);
  },
  component: SessionObservationsTableStory,
  parameters: { layout: 'padded' },
  title: 'Session/GDS/SessionObservationsTable',
} satisfies Meta<typeof SessionObservationsTableStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
