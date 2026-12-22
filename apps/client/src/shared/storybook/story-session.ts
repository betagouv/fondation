import type { QueryClient } from '@tanstack/react-query';

import type { DetailedNominationSessionDto } from '@api/types';
import { sessionKeys } from '@queries/nomination-sessions.queries';

export const STORY_SESSION_ID = 'session-1';

export const STORY_SESSION: DetailedNominationSessionDto = {
  date: { day: 20, month: 2, year: 2026 },
  dateRange: { max: '2100-12-31', min: '2000-01-01' },
  dsjPresentationDate: null,
  dueDate: null,
  formation: 'SIEGE',
  id: STORY_SESSION_ID,
  isArchivable: false,
  isArchived: false,
  isDeletable: false,
  isValidated: true,
  label: 'T 20/02/2026 (Transparence annuelle)',
  name: 'Transparence annuelle',
  observationsClosingDate: { day: 27, month: 2, year: 2026 },
  outcomes: [],
  positionStartDate: null,
  typeDeSaisine: 'TRANSPARENCE_GDS',
};

export function seedStorySession(client: QueryClient) {
  client.setQueryData(sessionKeys.detailSession({ sessionId: STORY_SESSION_ID }), STORY_SESSION);
}
