import { Link } from 'react-router';

import { GradeAndPoste } from '@/shared/components/GradeAndPoste';
import { getMagistratDetailsPath, getObservationDetailsPath } from '@/utils/route-path.utils';
import type { ListedObservation } from '@queries/observations.queries';

import { ObservationFollowUpTag } from './ObservationFollowUpTag';

// the cells of a row of observations, shared by the session tab and the observations tracking table

// the observant is repeated on each row of their bloc: each row opens its own observation
export function ObservantCell(props: { observation: ListedObservation; sessionId: string }) {
  const { id, nominationFile, observant } = props.observation;

  return (
    <div className="flex flex-col items-start gap-1 leading-6">
      {/* a flex item turns into a block, which draws the DSFR underline under its last line only */}
      <span>
        <Link
          className="fr-link fr-link--sm box-decoration-clone"
          to={getObservationDetailsPath({
            context: 'sg',
            nominationFileId: nominationFile.id,
            observationId: id,
            sessionId: props.sessionId,
          })}
        >
          {observant.name}
        </Link>
      </span>
      {observant.currentPoste && <span className="text-xs leading-6">{observant.currentPoste}</span>}
    </div>
  );
}

// as in the auditions tab: the profile icon marks a link to the magistrat page
export function ObservedCell(props: { observation: ListedObservation }) {
  const { magistrat } = props.observation.nominationFile;

  return (
    <div className="flex flex-col items-start gap-1 leading-6">
      {magistrat.id ? (
        <span>
          <Link
            className="fr-link fr-link--sm fr-icon-account-circle-fill fr-link--icon-left box-decoration-clone"
            to={getMagistratDetailsPath({ context: 'sg', magistratId: magistrat.id })}
          >
            {magistrat.name}
          </Link>
        </span>
      ) : (
        <span className="font-medium text-(--text-default-grey)">{magistrat.name}</span>
      )}
      <span className="text-xs leading-6">
        <GradeAndPoste boldGrade={false} grade={magistrat.grade} poste={magistrat.currentPoste} />
      </span>
    </div>
  );
}

export function TargetedCell(props: { observation: ListedObservation }) {
  const { targeted } = props.observation.nominationFile;

  return (
    <span className="leading-6">
      <GradeAndPoste boldGrade={false} grade={targeted.grade} poste={targeted.poste} />
    </span>
  );
}

export function FollowUpCell(props: { observation: ListedObservation }) {
  return <ObservationFollowUpTag followUp={props.observation.followUp} />;
}
