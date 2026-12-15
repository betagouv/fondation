import Alert from '@codegouvfr/react-dsfr/Alert';
import { FormattedMessage } from 'react-intl';

import type { ActivePropositions } from '../context/ObservationsModalContext';
import type { ListedObservedNominationFilesDto } from '@api/types';
import type { Observant } from '@queries/observations.queries';

type Proposition = ActivePropositions['items'][number];
type ObservedProposition = Proposition & { number: number | null };

/** the API tells which propositions the observant already observed: the selection is only matched against it */
export function splitObservedPropositions(
  propositions: readonly Proposition[],
  observedNominationFiles: ListedObservedNominationFilesDto['items'],
): { observed: ObservedProposition[]; remaining: Proposition[] } {
  const selected = new Map(propositions.map((proposition) => [proposition.id, proposition]));
  const observed = observedNominationFiles.flatMap(({ id, number }) => {
    const proposition = selected.get(id);
    return proposition ? [{ ...proposition, number }] : [];
  });
  const observedIds = new Set(observed.map(({ id }) => id));
  return { observed, remaining: propositions.filter(({ id }) => !observedIds.has(id)) };
}

export function ObservationBatchSummary(props: {
  observant: Observant | null;
  observed: readonly ObservedProposition[];
  remaining: readonly Proposition[];
}) {
  return (
    <div className="flex flex-col gap-4">
      {props.remaining.length > 0 && (
        <div>
          <p className="fr-mb-2v">
            <FormattedMessage
              defaultMessage={`{count, plural,
                one {Cette observation sera ajoutée à la proposition suivante :}
                other {Cette observation sera ajoutée aux {count, number} propositions suivantes :}}`}
              values={{ count: props.remaining.length }}
            />
          </p>
          {/* Chrome lets the keyboard scroll a long selection without a tabIndex */}
          <ul className="fr-mb-0 max-h-32 overflow-y-auto">
            {props.remaining.map(({ id, name }) => (
              <li key={id}>{name}</li>
            ))}
          </ul>
        </div>
      )}
      {/* @warning the live region is always rendered: a screen reader ignores one that appears already filled */}
      <div role="status">
        {props.observant && props.observed.length > 0 && (
          <Alert
            description={
              props.remaining.length > 0 ? (
                <>
                  <FormattedMessage
                    defaultMessage={`{count, plural,
                      one {Ce magistrat a déjà une observation sur la proposition suivante :}
                      other {Ce magistrat a déjà une observation sur les propositions suivantes :}}`}
                    tagName="p"
                    values={{ count: props.observed.length }}
                  />
                  {/* a proposition without a number goes by its proposed magistrat, in a list rather than a sentence */}
                  <ul className="fr-mb-0">
                    {props.observed.map(({ id, name, number }) => (
                      <li key={id}>{number === null ? name : `n° ${number}`}</li>
                    ))}
                  </ul>
                  <FormattedMessage
                    defaultMessage={`{count, plural,
                      one {L'observation sera ajoutée à l'autre.}
                      other {L'observation sera ajoutée aux autres.}}`}
                    tagName="p"
                    values={{ count: props.remaining.length }}
                  />
                </>
              ) : (
                <FormattedMessage
                  defaultMessage={`{count, plural,
                    one {Ce magistrat a déjà une observation sur la proposition sélectionnée.}
                    other {Ce magistrat a déjà une observation sur toutes les propositions sélectionnées.}}`}
                  values={{ count: props.observed.length }}
                />
              )
            }
            role={undefined}
            severity={props.remaining.length > 0 ? 'info' : 'warning'}
            small
          />
        )}
      </div>
    </div>
  );
}
