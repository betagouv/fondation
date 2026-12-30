import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { Tooltip } from '@/shared/ui/tooltip';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

import type { OrdreDuJourDocument } from './session-document-groups';

type Readiness = NonNullable<OrdreDuJourDocument['procesVerbalReadiness']>;

function MissingForProcesVerbal(props: { readiness: Exclude<Readiness, { status: 'READY' }> }) {
  const { formatList, formatMessage } = useIntl();
  const { readiness } = props;

  if (readiness.status === 'NEVER_PUBLISHED') {
    return (
      <FormattedMessage defaultMessage="Vous devez publier la transparence aux membres dans l'onglet Propositions" />
    );
  }

  const missing = [
    readiness.propositionsWithoutOutcome > 0 &&
      formatMessage(
        {
          defaultMessage: `renseigner l'issue de {count, plural,
            one {1 proposition}
            other {{count, number} propositions}}`,
        },
        { count: readiness.propositionsWithoutOutcome },
      ),
    readiness.propositionsWithoutRapporteur > 0 &&
      formatMessage(
        {
          defaultMessage: `affecter un rapporteur à {count, plural,
            one {1 proposition}
            other {{count, number} propositions}}`,
        },
        { count: readiness.propositionsWithoutRapporteur },
      ),
    readiness.propositionsWithUnpublishedRapporteur > 0 &&
      formatMessage({ defaultMessage: 'publier la transparence aux membres' }),
  ].filter((label) => typeof label === 'string');

  if (missing.length === 0) {
    return (
      <FormattedMessage defaultMessage="Chaque proposition de l'ordre du jour doit avoir une issue et un rapporteur publié" />
    );
  }

  return (
    <FormattedMessage
      defaultMessage="Pour générer le procès-verbal, il reste à {missing}"
      values={{ missing: formatList(missing, { type: 'conjunction' }) }}
    />
  );
}

export function NewProcesVerbalButton(props: { ordreDuJour: OrdreDuJourDocument; sessionId: string }) {
  const readiness = props.ordreDuJour.procesVerbalReadiness;
  if (!readiness) return null;

  if (readiness.status === 'READY') {
    return (
      <Button
        iconId="fr-icon-add-line"
        iconPosition="right"
        linkProps={{
          state: { ordreDuJourId: props.ordreDuJour.id },
          to: generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_NEW, { sessionId: props.sessionId }),
        }}
        priority="secondary"
        size="small"
      >
        <FormattedMessage defaultMessage="Générer un procès-verbal" />
      </Button>
    );
  }

  return (
    <Tooltip focusable label={<MissingForProcesVerbal readiness={readiness} />}>
      <Button disabled iconId="fr-icon-add-line" iconPosition="right" priority="secondary" size="small">
        <FormattedMessage defaultMessage="Générer un procès-verbal" />
      </Button>
    </Tooltip>
  );
}
