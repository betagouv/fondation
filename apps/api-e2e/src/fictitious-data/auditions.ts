import type { TestSteps } from '../steps.ts';
import { dayFromToday } from './dates.ts';
import type { Proposition, Session } from './sessions.ts';

/**
 * An audition without a date, two that the membres know the date of and one whose date changed since: the session
 * then tells the secretariat to publish again
 */
export async function planAuditions(
  steps: TestSteps,
  session: Session,
  {
    observation,
    propositions,
  }: { observation: { id: string; propositionId: string }; propositions: readonly Proposition[] },
): Promise<void> {
  for (const [index, { auditionRequired, id }] of propositions.entries()) {
    const path = { propositionId: id, sessionId: session.id };
    // the poste already requires it for some
    if (!auditionRequired) {
      await steps.sessions.updatePropositionAuditionRequest({ body: { requested: true }, path, throwOnError: true });
    }
    if (index === 0) continue;

    await steps.sessions.updatePropositionAuditionDate({
      body: { auditionDate: dayFromToday(14 + index), auditionTime: { hours: 9 + index, minutes: 30 } },
      path,
      throwOnError: true,
    });
  }
  await steps.observations.scheduleObservantAudition({
    body: { auditionDate: dayFromToday(15), auditionTime: { hours: 14, minutes: 0 } },
    path: { observationId: observation.id, propositionId: observation.propositionId, sessionId: session.id },
    throwOnError: true,
  });
  await steps.sessions.publishSessionAuditions({ path: { sessionId: session.id }, throwOnError: true });

  await steps.sessions.updatePropositionAuditionDate({
    body: { auditionDate: dayFromToday(22), auditionTime: { hours: 16, minutes: 0 } },
    path: { propositionId: propositions.at(-1)!.id, sessionId: session.id },
    throwOnError: true,
  });
}
