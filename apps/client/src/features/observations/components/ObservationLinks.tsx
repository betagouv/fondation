import type { ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { Tooltip } from '@/shared/ui/tooltip';
import type { PlainDateOnly } from '@/utils/date-only.util';
import { splitNameEnd } from '@/utils/magistrat-name.utils';
import { getObservationDetailsPath } from '@/utils/route-path.utils';
import type { PlainTimeOnly } from '@/utils/time-only.util';

import { ObservantAuditionIcon } from './ObservantAuditionIcon';

function ObservationAnnotationsIcon(props: { hasDescription: boolean; hasUserComment: boolean }) {
  const intl = useIntl();
  if (!props.hasDescription && !props.hasUserComment) return null;

  const annotations: string[] = [];
  if (props.hasDescription)
    annotations.push(intl.formatMessage({ defaultMessage: "un texte de l'observant" }));
  if (props.hasUserComment) annotations.push(intl.formatMessage({ defaultMessage: 'votre commentaire' }));

  const label = intl.formatMessage(
    { defaultMessage: 'Cette observation contient {annotations}' },
    { annotations: intl.formatList(annotations, { type: 'conjunction' }) },
  );

  return (
    <Tooltip label={label}>
      <i
        aria-label={label}
        className="ri-message-3-line fr-icon--sm fr-ml-1v text-(--text-action-high-blue-france)"
        role="img"
      />
    </Tooltip>
  );
}

const NAME_UNDERLINE =
  'bg-[linear-gradient(currentColor,currentColor)] bg-size-[100%_1px] bg-position-[0_calc(100%-2px)] bg-no-repeat';

function ObservantName(props: { children: ReactNode; magistrat: { name: string } }) {
  const { end, start } = splitNameEnd(props.magistrat.name);

  return (
    <>
      {start && <span className={NAME_UNDERLINE}>{`${start} `}</span>}
      <span className="whitespace-nowrap">
        <span className={NAME_UNDERLINE}>{end}</span>
        <span className="inline-flex items-center align-middle">{props.children}</span>
      </span>
    </>
  );
}

export function ObservationLinks(props: {
  context?: 'sg' | 'membre';
  sessionId: string;
  proposition: {
    id: string;
    name: string;
    observantsAnnonces: readonly string[];
    observations: {
      audition: { date: PlainDateOnly; time: PlainTimeOnly } | null;
      id: string;
      hasDescription: boolean;
      hasUserComment: boolean;
      magistrat: { id: string; name: string };
    }[];
  };
}) {
  return (
    <div className="flex flex-col gap-1">
      {props.proposition.observantsAnnonces.length > 0 && (
        <div className="text-sm">
          <span className="font-medium text-(--text-mention-grey)">
            <FormattedMessage defaultMessage="LODAM :" />{' '}
          </span>
          <span>{props.proposition.observantsAnnonces.join(', ')}</span>
        </div>
      )}

      {props.proposition.observations.length > 0 && (
        <ul className="fr-m-0 fr-p-0 flex list-none flex-col gap-y-1 text-sm">
          {props.proposition.observations.map((obs) => (
            <li className="fr-p-0" key={obs.id}>
              <Link
                className="bg-none! text-sm leading-6 whitespace-normal text-(--text-action-high-blue-france)"
                to={getObservationDetailsPath({
                  context: props.context ?? 'sg',
                  observationId: obs.id,
                  propositionId: props.proposition.id,
                  sessionId: props.sessionId,
                })}
              >
                <ObservantName magistrat={obs.magistrat}>
                  <ObservationAnnotationsIcon
                    hasDescription={obs.hasDescription}
                    hasUserComment={obs.hasUserComment}
                  />
                  <ObservantAuditionIcon audition={obs.audition} />
                </ObservantName>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!props.proposition.observantsAnnonces?.length && !props.proposition.observations?.length ? (
        <span className="text-sm text-(--text-mention-grey)">-</span>
      ) : null}
    </div>
  );
}
