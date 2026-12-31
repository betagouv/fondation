import Button from '@codegouvfr/react-dsfr/Button';
import Tag from '@codegouvfr/react-dsfr/Tag';
import { useId, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { ObservantAuditionIcon } from '../ObservantAuditionIcon';
import { ObservationFollowUpTag } from '../ObservationFollowUpTag';
import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import {
  useObservationsModal,
  type ActiveProposition,
} from '@/features/observations/context/ObservationsModalContext';
import { useObservationAttachmentActions } from '@/features/observations/hooks/useObservationAttachmentActions';
import { splitLodamObservantsAnnonces } from '@/features/observations/utils/split-lodam-observants-annonces';
import { FileList, FileListItem } from '@/shared/components/file-list';
import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { useTab } from '@/shared/hooks/useTab';
import { dateOnlyFromIso, formatDateOnly } from '@/utils/date-only.util';
import { getObservationDetailsPath } from '@/utils/route-path.utils';
import { useDownloadFileMutation } from '@queries/files.queries';
import {
  useGetObservationAttachmentUrlMutation,
  useObservationsQuery,
  type Observation,
} from '@queries/observations.queries';

const VISIBLE_OBSERVATIONS = 3;

function ObservationCard({
  canManage,
  canManageAttachments,
  context,
  observation,
  proposition,
}: {
  canManage: boolean;
  canManageAttachments: boolean;
  context: 'sg' | 'membre';
  observation: Observation;
  proposition: ActiveProposition;
}) {
  const intl = useIntl();
  const { edit, requestDelete } = useObservationsModal();
  const notifyFailure = useAttachmentFailureToast();
  const tab = useTab();
  const { isPending: isDownloading, mutate: download } = useDownloadFileMutation();
  const { isPending: isLoadingUrl, mutate: getAttachmentUrl } = useGetObservationAttachmentUrlMutation();
  const {
    detach,
    isPending: isUpdating,
    renaming,
  } = useObservationAttachmentActions({
    description: observation.description,
    id: observation.id,
    magistratId: observation.magistrat.id,
    propositionId: proposition.id,
    receptionDate: dateOnlyFromIso(observation.dateReception),
    sessionId: proposition.sessionId,
  });
  const isLoadingAttachment = isDownloading || isLoadingUrl || isUpdating;
  const [expanded, setExpanded] = useState(false);

  const attachmentCount = observation.attachments.length;
  const hasAttachments = attachmentCount > 0;
  const hasDescription = !!observation.description?.trim();
  const isExpandable = hasAttachments || hasDescription;
  const showHeadings = hasAttachments && hasDescription;
  const panelId = `observation-details-${observation.id}`;

  const toggleLabel =
    hasDescription && hasAttachments
      ? intl.formatMessage(
          {
            defaultMessage:
              "Voir le texte de l'observation et {count, plural, one {la pièce jointe} other {les # pièces jointes}}",
          },
          { count: attachmentCount },
        )
      : hasDescription
        ? intl.formatMessage({ defaultMessage: "Voir le texte de l'observation" })
        : intl.formatMessage(
            {
              defaultMessage: '{count, plural, one {Voir la pièce jointe} other {Voir les # pièces jointes}}',
            },
            { count: attachmentCount },
          );

  const handleOpenAttachment = (attachment: { id: string; name: string }) => {
    const attachmentTab = tab.openDeferred({
      message: intl.formatMessage({ defaultMessage: 'Ouverture de la pièce jointe...' }),
      title: attachment.name,
    });

    getAttachmentUrl(
      {
        fileId: attachment.id,
        observationId: observation.id,
        propositionId: proposition.id,
        sessionId: proposition.sessionId,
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

  const handleDownloadAttachment = (attachment: { id: string; name: string }) =>
    getAttachmentUrl(
      {
        fileId: attachment.id,
        observationId: observation.id,
        propositionId: proposition.id,
        sessionId: proposition.sessionId,
      },
      {
        onError: (error) => notifyFailure('download', attachment.name, error),
        onSuccess: (url) =>
          download(
            { name: attachment.name, url },
            { onError: (error) => notifyFailure('download', attachment.name, error) },
          ),
      },
    );

  const detailPath = getObservationDetailsPath({
    context,
    observationId: observation.id,
    propositionId: proposition.id,
    sessionId: proposition.sessionId,
  });
  const detailTitle = intl.formatMessage({
    defaultMessage: "Voir le détail de l'observation",
  });

  return (
    <li className="border border-(--border-default-grey) bg-(--background-default-grey)">
      {renaming.modal}
      <div className="flex flex-col gap-1.5 p-6">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                className="-my-0.5 w-fit py-0.5 text-base font-bold text-(--text-action-high-blue-france) hover:bg-(--background-default-grey-hover) hover:[--underline-hover-width:0]"
                title={detailTitle}
                to={detailPath}
              >
                {observation.magistrat.name}
              </Link>
              <ObservantAuditionIcon audition={observation.audition} />
              {observation.followUp && <ObservationFollowUpTag followUp={observation.followUp} />}
            </div>
            {observation.magistrat.currentPoste && (
              <div className="fr-mt-1v text-xs text-(--text-mention-grey)">
                {observation.magistrat.currentPoste}
              </div>
            )}
            {observation.relatedPropositions.length > 0 && (
              <p className="fr-mb-0 fr-mt-1v text-xs text-(--text-mention-grey)">
                <FormattedMessage
                  defaultMessage="Autres propositions observées : {propositions}"
                  values={{
                    propositions: intl.formatList(
                      observation.relatedPropositions.map((related) => (
                        <Link
                          key={related.observationId}
                          to={getObservationDetailsPath({
                            context,
                            observationId: related.observationId,
                            propositionId: related.propositionId,
                            sessionId: proposition.sessionId,
                          })}
                        >
                          {related.number === null ? (
                            related.magistratName
                          ) : (
                            <FormattedMessage
                              defaultMessage="n° {number}"
                              values={{ number: related.number }}
                            />
                          )}
                        </Link>
                      )),
                      { type: 'conjunction' },
                    ),
                  }}
                />
              </p>
            )}
          </div>
          {canManage && (
            <div className="-mr-2 flex shrink-0 gap-1">
              <Button
                iconId="ri-edit-line"
                onClick={() => edit(observation, proposition)}
                priority="tertiary no outline"
                size="small"
                title={intl.formatMessage({ defaultMessage: "Éditer l'observation" })}
              />
              <Button
                iconId="ri-delete-bin-line"
                onClick={() => requestDelete(observation, proposition)}
                priority="tertiary no outline"
                size="small"
                title={intl.formatMessage({ defaultMessage: "Supprimer l'observation" })}
              />
            </div>
          )}
        </div>

        <div className="fr-mt-2v flex items-center justify-between gap-2">
          <span className="text-sm-plus text-(--text-default-grey)">
            <FormattedMessage
              defaultMessage="Reçue le {date}"
              values={{ date: formatDateOnly(dateOnlyFromIso(observation.dateReception)) }}
            />
          </span>
          {isExpandable && (
            <Button
              aria-controls={panelId}
              aria-expanded={expanded}
              className="-mr-3 [&::after]:ml-1!"
              iconId={expanded ? 'fr-icon-arrow-up-s-line' : 'fr-icon-arrow-down-s-line'}
              iconPosition="right"
              onClick={() => setExpanded((value) => !value)}
              priority="tertiary no outline"
              size="small"
            >
              {toggleLabel}
            </Button>
          )}
        </div>

        {isExpandable && expanded && (
          <div className="fr-mt-1v flex flex-col gap-4 py-3" id={panelId}>
            {hasDescription && (
              <div>
                {showHeadings && (
                  <div className="fr-mb-1v fr-text--sm fr-text--bold">
                    <FormattedMessage defaultMessage="Texte de l'observation :" />
                  </div>
                )}
                <p className="fr-mb-0 text-sm-plus whitespace-pre-line text-(--text-default-grey)">
                  {observation.description}
                </p>
              </div>
            )}
            {hasAttachments && (
              <div>
                {showHeadings && (
                  <div className="fr-mb-1v fr-text--sm fr-text--bold">
                    <FormattedMessage
                      defaultMessage="{count, plural, one {Pièce jointe :} other {Pièces jointes :}}"
                      values={{ count: attachmentCount }}
                    />
                  </div>
                )}
                <FileList>
                  {observation.attachments.map((attachment) => (
                    <FileListItem
                      addedAt={attachment.addedAt}
                      addedBy={attachment.addedBy}
                      disabled={isLoadingAttachment}
                      key={attachment.id}
                      name={attachment.name}
                      onDelete={canManageAttachments ? () => detach(attachment) : undefined}
                      onDownload={() => handleDownloadAttachment(attachment)}
                      onOpen={() => handleOpenAttachment(attachment)}
                      onRename={canManageAttachments ? () => renaming.open(attachment) : undefined}
                      size={attachment.size}
                    />
                  ))}
                </FileList>
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

const OBSERVATIONS_SECTION_ID = 'magistrat-observations-section';

export function Observations(props: {
  context?: 'sg' | 'membre';
  headingLevel?: 2 | 3;
  magistratName: string;
  observantsAnnonces: string[] | null;
  propositionId: string;
  readOnly?: boolean;
  sessionId: string;
}) {
  const { magistratName, observantsAnnonces, propositionId, sessionId } = props;
  const intl = useIntl();
  const isSgNavigation = useIsSgNavigation();
  const context = props.context ?? (isSgNavigation ? 'sg' : 'membre');
  const canManage = !props.readOnly && context === 'sg';
  const { open } = useObservationsModal();
  const Heading = props.headingLevel === 2 ? 'h2' : 'h3';
  const headingClass = props.headingLevel === 2 ? 'fr-h6 fr-mb-0' : 'fr-mb-0 text-xl font-semibold';

  const [showAll, setShowAll] = useState(false);
  const { data } = useObservationsQuery({
    propositionId,
    sessionId,
  });
  const observations = data?.observations ?? [];
  const visibleObservations = showAll ? observations : observations.slice(0, VISIBLE_OBSERVATIONS);
  const hiddenCount = observations.length - visibleObservations.length;

  const proposition: ActiveProposition = { id: propositionId, name: magistratName, sessionId };
  const formattedObservantsAnnonces = observantsAnnonces
    ? splitLodamObservantsAnnonces(observantsAnnonces)
    : null;
  const observantsAnnoncesId = useId();
  const observationsCount = observations.length;

  if (!canManage && observationsCount === 0 && !formattedObservantsAnnonces) return null;

  return (
    <div id={OBSERVATIONS_SECTION_ID}>
      <div className="fr-mb-4v flex items-center justify-between gap-2">
        <Heading className={headingClass}>
          <FormattedMessage
            defaultMessage="{count, plural, =0 {Observants} one {Observant} other {Observants ({count})}}"
            values={{ count: observationsCount }}
          />
        </Heading>
        {canManage && (
          <Button
            className="btn-compact"
            onClick={() => open(proposition, 'create')}
            priority="secondary"
            size="small"
          >
            <FormattedMessage defaultMessage="Ajouter" />
          </Button>
        )}
      </div>

      {formattedObservantsAnnonces && (
        <div className="fr-mt-2v fr-mb-5v flex flex-wrap items-center gap-2">
          <span className="text-sm text-(--text-mention-grey)" id={observantsAnnoncesId}>
            <FormattedMessage defaultMessage={'Annoncés par la DSJ\u00A0:'} />
          </span>
          <ul aria-labelledby={observantsAnnoncesId} className="fr-raw-list flex flex-wrap gap-2">
            {formattedObservantsAnnonces.map((observant, index) => (
              <li key={`${observant}-${index}`}>
                <Tag small>{observant}</Tag>
              </li>
            ))}
          </ul>
        </div>
      )}

      {observations.length > 0 && (
        <ul
          aria-label={intl.formatMessage({ defaultMessage: 'Observations reçues' })}
          className="fr-raw-list fr-mt-2v flex flex-col gap-4"
        >
          {visibleObservations.map((observation) => (
            <ObservationCard
              canManage={canManage}
              canManageAttachments={canManage && !!data?.canManageAttachments}
              context={context}
              key={observation.id}
              observation={observation}
              proposition={proposition}
            />
          ))}
        </ul>
      )}

      {observations.length > VISIBLE_OBSERVATIONS && (
        <Button
          className="fr-mt-3v btn-compact"
          iconId={showAll ? 'fr-icon-arrow-up-s-line' : 'fr-icon-arrow-down-s-line'}
          iconPosition="right"
          onClick={() => setShowAll(!showAll)}
          priority="tertiary"
          size="small"
        >
          {showAll ? (
            <FormattedMessage defaultMessage="Afficher moins" />
          ) : (
            <FormattedMessage defaultMessage="Afficher plus ({count})" values={{ count: hiddenCount }} />
          )}
        </Button>
      )}

      {!formattedObservantsAnnonces && observations.length === 0 && (
        <div className="fr-mt-2v w-full leading-7 whitespace-pre-line text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Aucun observant sur cette proposition" />
        </div>
      )}
    </div>
  );
}
