import type { DateOnly } from '../../../utils/date-only';
import type { NominationFileOutcomeEnum } from '../../shared/nomination-file-outcome.enum';

import { laterPropositions } from './observation-block';
import { ObservationFollowUp, type ObservationFollowUpEnum } from './observation-follow-up';

type Session = { date: DateOnly; id: string };

export type PriorFollowUp = { comments: string[]; value: ObservationFollowUpEnum };

// the suite antérieure of a proposed magistrat: the follow-ups given to their latest bloc d'observations, made in
// a session published before the session of the dossier
export function priorFollowUps(props: {
  observations: readonly {
    dateReception: Date;
    followUp: ObservationFollowUpEnum | null;
    followUpComment: string | null;
    session: Session;
  }[];
  propositions: readonly { outcome: NominationFileOutcomeEnum | null; session: Session }[];
  session: Session;
}): PriorFollowUp[] {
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

  const given = Map.groupBy(
    block
      .flatMap(({ followUp, ...observation }) => (followUp ? [{ ...observation, followUp }] : []))
      .toSorted((a, b) => a.dateReception.getTime() - b.dateReception.getTime()),
    ({ followUp }) => followUp,
  );
  // a comment given to several observations at once (suite en lot) shows once
  return ObservationFollowUp.enum.flatMap((value) => {
    const observations = given.get(value);
    if (!observations) return [];

    const comments = new Set(observations.flatMap(({ followUpComment }) => followUpComment?.trim() || []));
    return [{ comments: [...comments], value }];
  });
}
