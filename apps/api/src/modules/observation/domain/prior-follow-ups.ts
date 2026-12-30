import type { DateOnly } from '../../../utils/date-only';
import type { IssuePropositionEnum } from '../../shared/issue-proposition.enum';

import { laterPropositions } from './observation-block';
import { ObservationFollowUp, type ObservationFollowUpEnum } from './observation-follow-up';

type Session = { date: DateOnly; id: string };

export type PriorFollowUp = { comments: string[]; value: ObservationFollowUpEnum };

// the suite antérieure of a proposed magistrat: the follow-ups given to their blocs d'observations made in a session
// published before the session of the proposition, since their last nomination
export function priorFollowUps(props: {
  observations: readonly {
    dateReception: Date;
    followUp: ObservationFollowUpEnum | null;
    followUpComment: string | null;
    session: Session;
  }[];
  propositions: readonly { issue: IssuePropositionEnum | null; session: Session }[];
  session: Session;
}): PriorFollowUp[] {
  // only an avis favorable or conforme nominates the magistrat: after a retrait, an avis défavorable or a proposition
  // still open, the suite of their observations stays relevant (Rémi, 2026-12-17)
  const nominations = props.propositions.filter(
    ({ issue, session }) =>
      issue === 'AVIS_CONFORME_OU_FAVORABLE' && props.session.date.isAfter(session.date),
  );
  // two sessions published the same day make one bloc: a proposition in either of them is not a later one
  const blocks = Map.groupBy(
    props.observations.filter(({ session }) => props.session.date.isAfter(session.date)),
    ({ session }) => session.date.toDate().getTime(),
  );
  const sinceLastNomination = [...blocks.values()].flatMap((block) => {
    const lastReception = new Date(Math.max(...block.map(({ dateReception }) => dateReception.getTime())));
    const later = [...new Set(block.map(({ session }) => session.id))].reduce(
      (propositions, sessionId) => laterPropositions({ lastReception, sessionId }, propositions),
      nominations,
    );
    return later.length ? [] : block;
  });

  const given = Map.groupBy(
    sinceLastNomination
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
