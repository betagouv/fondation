import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { usePropositionsTable } from '../context/propositions-table.context';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useToasts } from '@/shared/ui/toast';
import { Tooltip } from '@/shared/ui/tooltip';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import {
  useAutoAffectationMutation,
  useCountUnaffectedPropositionsQuery,
} from '@queries/nomination-sessions.queries';

import { MembreExclusionSelector } from './MembreExclusionSelector';

export function PropositionsAutoAffectationButton() {
  const toasts = useToasts();
  const confirmation = useConfirmModal();
  const { formatMessage } = useIntl();
  const { canManage, formation, sessionId } = usePropositionsTable();
  const { mutate: autoAffectation, isPending: isAutoAffecting } = useAutoAffectationMutation();
  const excludedMembreIdsRef = useRef<string[]>([]);

  const { data, isFetching } = useCountUnaffectedPropositionsQuery({ enabled: canManage, sessionId });

  const unaffectedPropositionsCount = data?.count ?? 0;

  const onAutoAffectation = useCallback(async () => {
    if (isFetching || !unaffectedPropositionsCount) {
      return;
    }

    excludedMembreIdsRef.current = [];

    const { isConfirmed } = await confirmation.waitForConfirmation({
      title: formatMessage({ defaultMessage: 'Affectation automatique' }),
      i18n: { confirm: formatMessage({ defaultMessage: 'Affecter automatiquement' }) },
      content: (
        <>
          <p>
            <FormattedMessage
              defaultMessage={
                `Vous allez affecter automatiquement <bold>{count, plural, one {# dossier} other {# dossiers}}</bold>, ` +
                `actuellement sans affectation.`
              }
              values={{
                bold: (x) => <strong className="font-bold">{x}</strong>,
                count: unaffectedPropositionsCount,
              }}
            />
          </p>
          <p>
            <FormattedMessage
              defaultMessage={
                `L'affectation automatique prend en compte un plan de charge sur la session, ainsi que les ` +
                `incompatibilités de juridictions configurées dans <link>"Gérer les membres"</link>`
              }
              values={{
                link: (x) => (
                  <Link onClick={confirmation.cancel} to={ROUTE_PATHS.SG.MANAGE_MEMBRES}>
                    {x}
                  </Link>
                ),
              }}
            />
          </p>
          <p>
            <FormattedMessage
              defaultMessage={
                `Une fois l'affectation faite, vous aurez toujours la possibilité de la modifier avant de la ` +
                `publier aux membres.`
              }
            />
          </p>
          <MembreExclusionSelector excludedMembreIdsRef={excludedMembreIdsRef} formation={formation} />
        </>
      ),
    });

    if (!isConfirmed) return;

    autoAffectation(
      {
        excludedMembreIds: excludedMembreIdsRef.current.length ? excludedMembreIdsRef.current : undefined,
        sessionId,
      },
      {
        onError: () => {
          toasts.error({
            title: formatMessage({
              defaultMessage: `Erreur lors de l'attribution automatique des rapports.`,
            }),
          });
        },
        onSuccess: () => {
          toasts.success({
            title: formatMessage(
              {
                defaultMessage: `{count, plural,
                  one {1 dossier affecté automatiquement}
                  other {{count, number} dossiers affectés automatiquement}}`,
              },
              { count: unaffectedPropositionsCount },
            ),
          });
        },
      },
    );
  }, [
    autoAffectation,
    confirmation,
    formatMessage,
    formation,
    isFetching,
    sessionId,
    toasts,
    unaffectedPropositionsCount,
  ]);

  if (!canManage) return null;

  const isBusy = isAutoAffecting || isFetching;
  const nothingToAffect =
    !isBusy && !unaffectedPropositionsCount
      ? formatMessage({ defaultMessage: 'Tous les dossiers ont des rapporteurs attribués' })
      : null;

  const button = (
    <Button
      className="min-h-9! py-1.5! aria-disabled:cursor-not-allowed aria-disabled:text-(--text-disabled-grey) aria-disabled:shadow-[inset_0_0_0_1px_var(--border-disabled-grey)]"
      disabled={isBusy}
      iconId={isAutoAffecting ? undefined : 'fr-icon-sparkling-2-line'}
      nativeButtonProps={nothingToAffect ? { 'aria-disabled': true } : undefined}
      onClick={nothingToAffect ? undefined : onAutoAffectation}
      priority="secondary"
      size="small"
    >
      {isAutoAffecting
        ? formatMessage({ defaultMessage: 'En cours...' })
        : formatMessage({ defaultMessage: 'Attribuer les rapports' })}
    </Button>
  );

  if (!nothingToAffect) return button;

  return <Tooltip label={nothingToAffect}>{button}</Tooltip>;
}
