import { useMemo } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from '@/shared/ui/menu';
import { formatDateOnly } from '@/utils/date-only.util';
import { getNewOrdreDuJourPath, ROUTE_PATHS } from '@/utils/route-path.utils';
import type { DocGenerationSessionReadinessDto } from '@api/types';
import { useIsSessionReadyForDocGenerationQuery } from '@queries/ordre-du-jour.queries';

function OrdreDuJourBlockerHint(props: { blocker: DocGenerationSessionReadinessDto['ordreDuJourBlocker'] }) {
  if (props.blocker === 'ARCHIVED') {
    return <FormattedMessage defaultMessage="Cette transparence est archivée" />;
  }

  if (props.blocker === 'NO_AFFECTATION') {
    return (
      <FormattedMessage defaultMessage="Vous devez affecter des rapporteurs dans l'onglet Propositions" />
    );
  }

  if (props.blocker === 'ALL_PROPOSITIONS_IN_NOTICE') {
    return (
      <FormattedMessage defaultMessage="Toutes les propositions ont déjà été actées dans des ordres du jour restitués" />
    );
  }

  return null;
}

function ProcesVerbalBlockerHint(props: {
  blocker: DocGenerationSessionReadinessDto['procesVerbalBlocker'];
}) {
  const { blocker } = props;

  const { formatList, formatMessage } = useIntl();

  if (!blocker) return null;

  if (blocker.reason === 'NO_ORDRE_DU_JOUR') {
    return <FormattedMessage defaultMessage="Vous devez d'abord générer un ordre du jour" />;
  }

  if (blocker.reason === 'ALL_ORDRES_DU_JOUR_HAVE_PROCES_VERBAL') {
    return <FormattedMessage defaultMessage="Tous les ordres du jour ont déjà un procès-verbal" />;
  }

  if (blocker.reason === 'NEVER_PUBLISHED') {
    return (
      <FormattedMessage defaultMessage="Vous devez publier la transparence aux membres dans l'onglet Propositions" />
    );
  }

  const ordresDuJour = blocker.ordresDuJour;

  if (ordresDuJour.length === 0) {
    return (
      <FormattedMessage defaultMessage="Chaque proposition de l'ordre du jour doit avoir une issue et un rapporteur publié" />
    );
  }

  function ordreDuJourName(ordreDuJour: (typeof ordresDuJour)[number]): string {
    return formatMessage(
      {
        defaultMessage: `ODJ - {date} - {initials} ({count, plural,
          one {1 proposition}
          other {{count, number} propositions}})`,
      },
      {
        count: ordreDuJour.propositionsCount,
        date: formatDateOnly(ordreDuJour.meetingDate),
        initials: ordreDuJour.presidentDeSeanceInitials,
      },
    );
  }

  function formatMissing(ordreDuJour: (typeof ordresDuJour)[number]): string {
    return formatList(
      [
        ordreDuJour.propositionsWithoutOutcome > 0 &&
          formatMessage(
            {
              defaultMessage: `renseigner l'issue de {count, plural,
                one {1 proposition}
                other {{count, number} propositions}}`,
            },
            { count: ordreDuJour.propositionsWithoutOutcome },
          ),
        ordreDuJour.propositionsWithoutRapporteur > 0 &&
          formatMessage(
            {
              defaultMessage: `affecter un rapporteur à {count, plural,
                one {1 proposition}
                other {{count, number} propositions}}`,
            },
            { count: ordreDuJour.propositionsWithoutRapporteur },
          ),
        ordreDuJour.propositionsWithUnpublishedRapporteur > 0 &&
          formatMessage({ defaultMessage: 'publier la transparence aux membres' }),
      ].filter((label) => typeof label === 'string'),
      { type: 'conjunction' },
    );
  }

  return (
    <span className="flex flex-col items-start gap-1">
      {ordresDuJour.map((ordreDuJour) => (
        <span key={ordreDuJour.ordreDuJourId}>
          <span className="font-bold">{ordreDuJourName(ordreDuJour)}</span>
          {'\u00A0: '}
          {formatMissing(ordreDuJour)}
        </span>
      ))}
    </span>
  );
}

export function DocGenerationMenu(props: { sessionId: string }) {
  const { data: readiness } = useIsSessionReadyForDocGenerationQuery({
    sessionId: props.sessionId,
  });

  const procesVerbalPath = useMemo(
    () =>
      generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_NEW, {
        sessionId: props.sessionId,
      }),
    [props.sessionId],
  );

  const canCreateOrdreDuJour = !!readiness?.canCreateOrdreDuJour;
  const canCreateProcesVerbal = !!readiness?.canCreateProcesVerbal;

  return (
    <MenuRoot>
      <MenuTrigger className="py-2!" iconId="fr-icon-folder-2-line" priority="primary" size="small">
        <FormattedMessage defaultMessage="Générer la documentation" />
        <i aria-hidden className="fr-icon-arrow-down-s-line fr-icon--sm fr-ml-1v" />
      </MenuTrigger>

      <MenuContent>
        {!readiness ? null : canCreateOrdreDuJour ? (
          <MenuItem className="px-3! py-2!" linkProps={{ to: getNewOrdreDuJourPath(props.sessionId) }}>
            <span className="flex max-w-lg flex-col items-start gap-2 text-left whitespace-normal">
              <span className="flex items-center gap-2">
                <i aria-hidden className="ri-calendar-line fr-icon--sm" />
                <FormattedMessage defaultMessage="Ordre du jour" />
              </span>
              {readiness.ordreDuJourWarning && (
                <span className="text-xs leading-5 font-normal text-(--text-default-warning)">
                  {readiness.ordreDuJourWarning === 'NEVER_PUBLISHED' ? (
                    <FormattedMessage defaultMessage="Les affectations n'ont jamais été publiées : l'ordre du jour s'affichera sans aucun rapporteur" />
                  ) : (
                    <FormattedMessage defaultMessage="Des affectations ne sont pas encore publiées : l'ordre du jour reprendra les rapporteurs de la dernière publication" />
                  )}
                </span>
              )}
            </span>
          </MenuItem>
        ) : (
          <MenuItem className="px-3! py-2!" disabled>
            <span className="flex max-w-lg flex-col items-start gap-2 text-left whitespace-normal">
              <span className="flex items-center gap-2">
                <i aria-hidden className="ri-calendar-line fr-icon--sm" />
                <FormattedMessage defaultMessage="Ordre du jour" />
              </span>
              <span className="text-xs leading-5 font-normal text-(--text-mention-grey)">
                <OrdreDuJourBlockerHint blocker={readiness?.ordreDuJourBlocker ?? null} />
              </span>
            </span>
          </MenuItem>
        )}

        {!readiness ? null : canCreateProcesVerbal ? (
          <MenuItem className="px-3! py-2!" linkProps={{ to: procesVerbalPath }}>
            <span className="flex items-center gap-2">
              <i aria-hidden className="ri-file-text-line fr-icon--sm" />
              <FormattedMessage defaultMessage="Procès-verbal" />
            </span>
          </MenuItem>
        ) : (
          <MenuItem className="px-3! py-2!" disabled>
            <span className="flex max-w-lg flex-col items-start gap-2 text-left whitespace-normal">
              <span className="flex items-center gap-2">
                <i aria-hidden className="ri-file-text-line fr-icon--sm" />
                <FormattedMessage defaultMessage="Procès-verbal" />
              </span>
              <span className="text-xs leading-5 font-normal text-(--text-mention-grey)">
                <ProcesVerbalBlockerHint blocker={readiness?.procesVerbalBlocker ?? null} />
              </span>
            </span>
          </MenuItem>
        )}
      </MenuContent>
    </MenuRoot>
  );
}
