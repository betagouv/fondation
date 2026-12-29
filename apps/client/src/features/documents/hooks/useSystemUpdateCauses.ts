import { defineMessages, useIntl } from 'react-intl';

import type { FoundSessionDocsDto } from '@api/types';

export type SystemUpdateCause = NonNullable<
  FoundSessionDocsDto['items'][number]['draftUpdate']
>['causes'][number];

// each reads after "suite", so that several of them join into one sentence
const SYSTEM_UPDATE_CAUSES = defineMessages<SystemUpdateCause>({
  DEPORT: { defaultMessage: "au changement des membres déportés d'une proposition" },
  DESIGNATION: {
    defaultMessage:
      "au changement du nom ou du titre d'un membre déporté, ou du nom d'un rapporteur, d'un membre présent, du président de séance ou du secrétaire",
  },
  ORDRE_DU_JOUR_DATE: { defaultMessage: "au changement de date de l'ordre du jour" },
  ORDRE_DU_JOUR_PROPOSITIONS: {
    defaultMessage: "à l'ajout ou au retrait de propositions dans l'ordre du jour",
  },
  ORDRE_DU_JOUR_TEXT: { defaultMessage: "à la modification du texte d'une proposition dans l'ordre du jour" },
  OUTCOME: { defaultMessage: "au changement d'issue d'une proposition" },
  RAPPORTEURS: { defaultMessage: 'au changement de rapporteurs' },
  SESSION_DATE: { defaultMessage: 'au changement de date de la session' },
});

export function useSystemUpdateCauses() {
  const { formatList, formatMessage } = useIntl();

  return (causes: readonly SystemUpdateCause[]) =>
    formatList(
      causes.map((cause) => formatMessage(SYSTEM_UPDATE_CAUSES[cause])),
      { type: 'conjunction' },
    );
}
