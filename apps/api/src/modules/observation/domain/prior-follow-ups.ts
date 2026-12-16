import type { DateOnly } from '../../../utils/date-only';
import type { NominationFileOutcomeEnum } from '../../shared/nomination-file-outcome.enum';

import { laterPropositions } from './observation-block';
import { ObservationFollowUp, type ObservationFollowUpEnum } from './observation-follow-up';

type Session = { date: DateOnly; id: string };

// the suite antérieure of a proposed magistrat: the follow-ups given to their latest bloc d'observations, made in
// a session published before the session of the dossier
export function priorFollowUps(props: {
  observations: readonly {
    dateReception: Date;
    followUp: ObservationFollowUpEnum | null;
    session: Session;
  }[];
  propositions: readonly { outcome: NominationFileOutcomeEnum | null; session: Session }[];
  session: Session;
}): ObservationFollowUpEnum[] {
  const prior = props.observations.filter(({ session }) => props.session.date.isAfter(session.date));
  const latest = prior.reduce<DateOnly | null>(
    (date, { session }) => (date && !session.date.isAfter(date) ? date : session.date),
    null,
  );
  if (!latest) return [];

  const block = prior.filter(({ session }) => session.date.equals(latest));
  const lastReception = new Date(Math.max(...block.map(({ dateReception }) => dateReception.getTime())));
  // two sessions published the same day make one bloc: a proposition in either of them is not a later one
  const later = [...new Set(block.map(({ session }) => session.id))].reduce(
    (propositions, sessionId) => laterPropositions({ lastReception, sessionId }, propositions),
    props.propositions,
  );
  // a sursis à statuer leaves the proposition open: the suite still holds
  const hidingSuite = later.some(
    ({ outcome, session }) => outcome !== 'SUSPENDED' && props.session.date.isAfter(session.date),
  );
  if (hidingSuite) return [];

  const given = new Set(block.flatMap(({ followUp }) => (followUp ? [followUp] : [])));
  return ObservationFollowUp.enum.filter((followUp) => given.has(followUp));
}
