import Alert from '@codegouvfr/react-dsfr/Alert';
import Button from '@codegouvfr/react-dsfr/Button';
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

export function ObservationBatchSummary(props: { remaining: readonly Proposition[] }) {
  if (props.remaining.length === 0) return null;
  return (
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
  );
}

export function ObservationAlreadyObservedStatus(props: {
  failure: string | null;
  isRetrying: boolean;
  observant: Observant | null;
  observed: readonly ObservedProposition[];
  onRetry: () => void;
  remaining: readonly Proposition[];
}) {
  return (
    // @warning the live region is always rendered: a screen reader ignores one that appears already filled
    <div role="status">
      {props.observant && props.failure !== null && (
        <Alert
          className="fr-mt-4v"
          description={
            <>
              <FormattedMessage
                defaultMessage="Impossible de vérifier les propositions déjà observées par ce magistrat. {failure}"
                tagName="p"
                values={{ failure: props.failure }}
              />
              <Button
                className="fr-mt-2v"
                disabled={props.isRetrying}
                onClick={props.onRetry}
                priority="secondary"
                size="small"
                type="button"
              >
                <FormattedMessage defaultMessage="Réessayer" />
              </Button>
            </>
          }
          role={undefined}
          severity="error"
          small
        />
      )}
      {props.observant && props.observed.length > 0 && (
        <Alert
          className="fr-mt-4v"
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
  );
}
