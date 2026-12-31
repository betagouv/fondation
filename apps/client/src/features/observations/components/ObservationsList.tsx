import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';

import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { useTab } from '@/shared/hooks/useTab';
import { dateOnlyFromIso, formatDateOnly } from '@/utils/date-only.util';
import { getObservationDetailsPath } from '@/utils/route-path.utils';
import {
  useGetObservationAttachmentUrlMutation,
  useObservationsQuery,
  type Observation,
} from '@queries/observations.queries';

function ObservationCard(props: {
  observation: Observation;
  onEdit: (observation: Observation) => void;
  onRequestDelete: (observation: Observation) => void;
  propositionId: string;
  sessionId: string;
}) {
  const intl = useIntl();
  const notifyFailure = useAttachmentFailureToast();
  const tab = useTab();
  const { mutate: getAttachmentUrl, isPending: isLoadingAttachment } =
    useGetObservationAttachmentUrlMutation();

  const handleOpenAttachment = (attachment: { id: string; name: string }) => {
    const attachmentTab = tab.openDeferred({
      message: intl.formatMessage({ defaultMessage: 'Ouverture de la pièce jointe...' }),
      title: attachment.name,
    });

    getAttachmentUrl(
      {
        fileId: attachment.id,
        observationId: props.observation.id,
        propositionId: props.propositionId,
        sessionId: props.sessionId,
      },
      {
        onError: (error) => {
          attachmentTab.cancel();
          notifyFailure('open', attachment.name, error);
        },
        onSuccess: (url) => attachmentTab.settle(url),
      },
    );
  };

  return (
    <div className="fr-p-4v rounded-sm border bg-(--background-default-grey) shadow-xs">
      <div className="fr-mb-2v flex items-start justify-between">
        <div>
          <div className="text-sm text-(--text-mention-grey)">
            <FormattedMessage
              defaultMessage="Reçue le {date}"
              values={{ date: formatDateOnly(dateOnlyFromIso(props.observation.dateReception)) }}
            />
          </div>
          <div className="font-medium">
            <FormattedMessage
              defaultMessage="Observant : {name}"
              values={{
                name: [props.observation.magistrat.name, props.observation.magistrat.currentPoste]
                  .filter(Boolean)
                  .join(' - '),
              }}
            />
          </div>
        </div>
        <div className="flex gap-1">
          <Button
            iconId="ri-file-text-line"
            linkProps={{
              to: getObservationDetailsPath({
                context: 'sg',
                observationId: props.observation.id,
                propositionId: props.propositionId,
                sessionId: props.sessionId,
              }),
            }}
            priority="tertiary no outline"
            size="small"
            title={intl.formatMessage(
              { defaultMessage: "Voir le détail de l'observation par {name}" },
              { name: props.observation.magistrat.name },
            )}
          />
          <Button
            iconId="ri-edit-line"
            onClick={() => props.onEdit(props.observation)}
            priority="tertiary no outline"
            size="small"
            title={intl.formatMessage({ defaultMessage: 'Éditer' })}
          />
          <Button
            iconId="ri-delete-bin-line"
            onClick={() => props.onRequestDelete(props.observation)}
            priority="tertiary no outline"
            size="small"
            title={intl.formatMessage({ defaultMessage: 'Supprimer' })}
          />
        </div>
      </div>

      {props.observation.attachments.length > 0 && (
        <div className="fr-mt-3v fr-pt-3v border-t">
          <div className="fr-mb-2v fr-text--sm fr-text--bold">
            <FormattedMessage defaultMessage="Pièces jointes:" />
          </div>
          <ul className="fr-raw-list">
            {props.observation.attachments.map((attachment) => (
              <li key={attachment.id} className="fr-mb-2v">
                <Button
                  disabled={isLoadingAttachment}
                  iconId="ri-file-download-line"
                  onClick={() => handleOpenAttachment(attachment)}
                  priority="tertiary no outline"
                  size="small"
                >
                  {attachment.name}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {props.observation.createdBy && (
        <div className="fr-mt-3v text-xs text-(--text-disabled-grey)">
          <FormattedMessage
            defaultMessage="Créée par {name} le {date, date, zonedDateShort}"
            values={{
              date: new Date(props.observation.createdAt),
              name: `${props.observation.createdBy.lastName} ${props.observation.createdBy.firstName}`,
            }}
          />
        </div>
      )}
    </div>
  );
}

export function ObservationsList(props: {
  onAdd: () => void;
  onEdit: (observation: Observation) => void;
  onRequestDelete: (observation: Observation) => void;
  propositionId: string;
  sessionId: string;
}) {
  const intl = useIntl();
  const { data, isLoading } = useObservationsQuery({
    propositionId: props.propositionId,
    sessionId: props.sessionId,
  });

  const observations = data?.observations ?? [];

  return (
    <div className="fr-mt-6v">
      <div className="fr-mb-4v flex items-center justify-between">
        <h2 className="fr-mb-0 text-xl font-semibold">
          <FormattedMessage defaultMessage="Observations ({count})" values={{ count: observations.length }} />
        </h2>
        <Button
          iconId="ri-add-line"
          onClick={props.onAdd}
          priority="primary"
          size="small"
          title={intl.formatMessage({ defaultMessage: 'Ajouter une observation' })}
        />
      </div>

      {isLoading ? (
        <div className="text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Chargement..." />
        </div>
      ) : observations.length === 0 ? (
        <div className="fr-p-4v rounded-sm bg-(--background-alt-grey) text-center text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Aucune observation pour ce dossier" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {observations.map((observation) => (
            <ObservationCard
              key={observation.id}
              observation={observation}
              onEdit={props.onEdit}
              onRequestDelete={props.onRequestDelete}
              propositionId={props.propositionId}
              sessionId={props.sessionId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
