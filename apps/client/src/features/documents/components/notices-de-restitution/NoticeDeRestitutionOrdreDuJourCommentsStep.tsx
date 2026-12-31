import { Accordion } from '@codegouvfr/react-dsfr/Accordion';
import Alert from '@codegouvfr/react-dsfr/Alert';
import ButtonsGroup from '@codegouvfr/react-dsfr/ButtonsGroup';
import Input from '@codegouvfr/react-dsfr/Input';
import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useNoticeDeRestitution } from '@/features/documents/context/notice-de-restitution.context';
import { useListNoticesDeRestitutionOrdresDuJourQuery } from '@queries/ordre-du-jour.queries';

export function NoticeDeRestitutionOrdreDuJourCommentsStep(props: { className?: string }) {
  const { formatMessage } = useIntl();
  const {
    createNoticeDeRestitution,
    goToMetadata,
    hasAllMandatoryMetadata,
    hasFailed,
    isDisabled,
    isUnchanged,
    noticeDeRestitutionId,
    state,
  } = useNoticeDeRestitution();

  const { data: ordresDuJourData } = useListNoticesDeRestitutionOrdresDuJourQuery({
    ignoreNoticeDeRestitutionId: noticeDeRestitutionId ?? undefined,
  });

  const ordreDuJourIds = Object.keys(state.ordresDuJour);
  const ordresDuJour = useMemo(
    () => (ordresDuJourData?.items ?? []).filter(({ id }) => ordreDuJourIds.includes(id)),
    [ordresDuJourData, ordreDuJourIds],
  );

  const uniqueOrdresDuJour = useMemo(() => {
    const seenSessions = new Set<string>();
    return ordresDuJour.filter(({ session }) => {
      if (seenSessions.has(session.id)) return false;
      seenSessions.add(session.id);
      return true;
    });
  }, [ordresDuJour]);

  const [comments, setComments] = useState<Record<string, string | null>>(() => ({ ...state.ordresDuJour }));

  const sessionComments = useMemo(
    () => new Map(uniqueOrdresDuJour.map(({ id, session }) => [id, session.comment] as const)),
    [uniqueOrdresDuJour],
  );
  const commentOf = useCallback(
    (ordreDuJourId: string) => comments[ordreDuJourId] ?? sessionComments.get(ordreDuJourId) ?? '',
    [comments, sessionComments],
  );

  const onCommentChange = useCallback((ordreDuJourId: string, value: string) => {
    setComments((prev) => ({ ...prev, [ordreDuJourId]: value }));
  }, []);

  // a comment emptied on purpose stays '' in the state, null would bring the session one back
  const ordresDuJourToSave = useMemo(
    () => Object.fromEntries(ordreDuJourIds.map((id) => [id, commentOf(id).trim()])),
    [ordreDuJourIds, commentOf],
  );

  const onSubmit = useCallback(
    () => createNoticeDeRestitution({ ordresDuJour: ordresDuJourToSave }),
    [ordresDuJourToSave, createNoticeDeRestitution],
  );

  return (
    <div className={clsx('mx-auto max-w-2xl', props.className)}>
      {!hasAllMandatoryMetadata && (
        <Alert
          className="fr-mb-6v"
          description={
            <FormattedMessage defaultMessage="Les données de la séance ont été perdues, probablement après un rechargement de la page. Revenez à l'étape précédente pour les saisir à nouveau." />
          }
          severity="warning"
          title={<FormattedMessage defaultMessage="Données de la séance incomplètes" />}
        />
      )}

      {hasFailed && (
        <Alert
          className="fr-mb-6v"
          description={
            <FormattedMessage defaultMessage="Réessayez et prévenez le support si cela persiste." />
          }
          severity="error"
          title={<FormattedMessage defaultMessage="L'enregistrement de la notice a échoué" />}
        />
      )}

      {uniqueOrdresDuJour.map((ordreDuJour, i) => (
        <Accordion defaultExpanded={i === 0} key={ordreDuJour.id} label={ordreDuJour.session.name}>
          <Input
            label={formatMessage({ defaultMessage: 'Commentaire' })}
            nativeTextAreaProps={{
              onChange: (e) => onCommentChange(ordreDuJour.id, e.target.value),
              rows: 4,
              style: { fieldSizing: 'content' },
              value: commentOf(ordreDuJour.id),
            }}
            textArea
          />
        </Accordion>
      ))}

      <ButtonsGroup
        alignment="right"
        buttons={[
          {
            children: formatMessage({ defaultMessage: 'Retour' }),
            onClick: goToMetadata,
            priority: 'secondary',
            type: 'button',
          },
          {
            children: formatMessage({ defaultMessage: 'Enregistrer la notice' }),
            disabled:
              isDisabled || !hasAllMandatoryMetadata || isUnchanged({ ordresDuJour: ordresDuJourToSave }),
            onClick: onSubmit,
            type: 'button',
          },
        ]}
        className="fr-mt-6v"
        inlineLayoutWhen="md and up"
      />
    </div>
  );
}
