import type { TestSteps } from '../steps.ts';
import { observationForm } from '../utils/observation.ts';
import type { Account } from './accounts.ts';
import { isoDayFromToday } from './dates.ts';
import { pdf } from './files.ts';
import type { Proposition, Session } from './sessions.ts';

type Magistrat = { id: string };

/** gives back the observation whose magistrat is still to be heard */
export async function writeObservations(
  steps: TestSteps,
  session: Session,
  {
    magistrats,
    membre,
    propositions,
    receivedDaysAgo,
  }: {
    magistrats: readonly Magistrat[];
    membre?: Account;
    propositions: readonly Proposition[];
    receivedDaysAgo: number;
  },
): Promise<{ id: string; propositionId: string }> {
  async function observe(
    proposition: Proposition,
    magistrat: Magistrat,
    description: string | null,
    files: File[] = [],
  ) {
    const { data } = await steps.observations.createObservation({
      body: {
        files,
        form: observationForm({
          dateReception: isoDayFromToday(-receivedDaysAgo),
          description,
          magistratId: magistrat.id,
        }),
      },
      path: { propositionId: proposition.id, sessionId: session.id },
      throwOnError: true,
    });
    return { id: data.id, propositionId: proposition.id };
  }

  const [several, ...singles] = magistrats;
  await steps.observations.createObservations({
    body: {
      form: observationForm({
        dateReception: isoDayFromToday(-receivedDaysAgo - 2),
        description: '<p>Demande le même poste depuis trois ans.</p>',
        magistratId: several!.id,
        propositionIds: propositions.slice(0, 3).map(({ id }) => id),
      }),
    },
    path: { sessionId: session.id },
    throwOnError: true,
  });

  const followUps = [
    { comment: null, followUp: 'REFERENCE' },
    { comment: 'Situation familiale à signaler à la chancellerie.', followUp: 'ALERT' },
    { comment: 'Profil à retenir pour un poste de cabinet.', followUp: 'INTERESTING' },
  ] as const;
  for (const [index, body] of followUps.entries()) {
    const { id: observationId, propositionId } = await observe(
      propositions[index]!,
      singles[index]!,
      '<p>Fait valoir son ancienneté et son expérience de la matière.</p>',
      index === 0 ? [pdf("Lettre d'observations")] : [],
    );
    await steps.observations.followUpOnObservation({
      body,
      path: { observationId, propositionId, sessionId: session.id },
      throwOnError: true,
    });
    if (index === 0 && membre) {
      await membre.steps.observations.writeMembreComment({
        body: { comment: '<p>Observation fondée. En parler avec le rapporteur.</p>' },
        path: { observationId, propositionId, sessionId: session.id },
        throwOnError: true,
      });
    }
  }

  for (const [magistrat, body] of [
    [several!, { comment: 'Pièces demandées au magistrat.', status: 'IN_PROGRESS' }],
    [singles[0]!, { comment: null, status: 'DONE' }],
  ] as const) {
    await steps.observations.updateObservationBlockTracking({
      body,
      path: { magistratId: magistrat.id, sessionId: session.id },
      throwOnError: true,
    });
  }

  return observe(propositions[3]!, singles[3]!, null);
}
