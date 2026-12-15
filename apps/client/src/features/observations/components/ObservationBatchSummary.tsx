import { FormattedMessage } from 'react-intl';

import type { ActivePropositions } from '../context/ObservationsModalContext';

export function ObservationBatchSummary(props: { propositions: ActivePropositions['items'] }) {
  return (
    <div>
      <p className="fr-mb-2v">
        <FormattedMessage
          defaultMessage={`{count, plural,
            one {Cette observation sera ajoutée à la proposition suivante :}
            other {Cette observation sera ajoutée aux {count, number} propositions suivantes :}}`}
          values={{ count: props.propositions.length }}
        />
      </p>
      {/* Chrome lets the keyboard scroll a long selection without a tabIndex */}
      <ul className="fr-mb-0 max-h-32 overflow-y-auto">
        {props.propositions.map(({ id, name }) => (
          <li key={id}>{name}</li>
        ))}
      </ul>
    </div>
  );
}
