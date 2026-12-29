import Badge from '@codegouvfr/react-dsfr/Badge';
import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback, type ChangeEvent, type MouseEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { NoticeDeRestitutionAuthoring } from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionAuthoring';
import { useRestitutionModal } from '@/features/documents/context/restitution-modal.context';
import { RestitutionModalProvider } from '@/features/documents/context/RestitutionModalProvider';
import { FormationBadge } from '@/shared/components/formation-badge';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useSelection } from '@/shared/hooks/useSelection';
import { SelectionCheckbox } from '@/shared/ui/checkbox';
import { IconButton } from '@/shared/ui/icon-button';
import { IconLink } from '@/shared/ui/icon-link';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { LinkButton } from '@/shared/ui/link-button';
import { useToasts } from '@/shared/ui/toast';
import { formatDateOnly } from '@/utils/date-only.util';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { timeOnlyToDate } from '@/utils/time-only.util';
import { toInitials } from '@/utils/user.utils';
import {
  useDeleteNoticeDeRestitutionMutation,
  useListNoticesDeRestitutionToRestituerQuery,
  useOpenNoticeDeRestitutionPdfDocumentMutation,
} from '@queries/ordre-du-jour.queries';

export function NoticesDeRestitutionList() {
  return (
    <RestitutionModalProvider>
      <InnerNoticesDeRestitutionList />
    </RestitutionModalProvider>
  );
}

function InnerNoticesDeRestitutionList() {
  const confirmation = useConfirmModal();
  const toasts = useToasts();
  const { formatMessage } = useIntl();
  const { data: noticesDeRestitution, isSuccess } = useListNoticesDeRestitutionToRestituerQuery();

  const openPdf = useOpenNoticeDeRestitutionPdfDocumentMutation();
  const mutateDeletion = useDeleteNoticeDeRestitutionMutation();
  const restitutionModal = useRestitutionModal();

  const noticeItems = (noticesDeRestitution?.items ?? []).map((item) => ({
    authoring: {
      createdAt: item.createdAt,
      createdBy: item.createdBy,
      updatedAt: item.updatedAt,
      updatedBy: item.updatedBy,
    },
    canRestituer: item.canRestituer,
    date: formatDateOnly(item.date),
    formation: item.formation,
    hasRemovedOrdresDuJour: item.hasRemovedOrdresDuJour,
    id: item.id,
    initials: toInitials(item.presidentDeSeance),
    isDraft: item.status === 'DRAFT',
    name: formatMessage(
      { defaultMessage: 'NDR {date}, {time, time, short} - {initials}' },
      {
        date: formatDateOnly(item.date),
        initials: toInitials(item.presidentDeSeance),
        time: timeOnlyToDate(item.time),
      },
    ),
    outdated: item.outdated,
    startTime: item.time,
    time: timeOnlyToDate(item.time),
  }));

  const onClickOnNoticeDeRestitution = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      const { noticeDeRestitutionId } = e.currentTarget.dataset;
      if (!noticeDeRestitutionId) return;

      openPdf.mutate({ noticeDeRestitutionId });
    },
    [openPdf],
  );

  const selection = useSelection({
    defaultSelection: [],
    items: noticeItems,
    toString: ({ id }) => id,
  });

  const onCheckboxChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => selection.toggle(event.target.value, event.target.checked),
    [selection],
  );

  const restituer = useCallback(() => {
    const noticesDeRestitution = noticeItems
      .filter((noticeDeRestitution) => selection.has(noticeDeRestitution))
      .map((noticeDeRestitution) => ({
        name: noticeDeRestitution.name,
        noticeDeRestitutionId: noticeDeRestitution.id,
        startTime: noticeDeRestitution.startTime,
      }));
    if (noticesDeRestitution.length === 0) return;

    restitutionModal.restituerNoticesDeRestitution(noticesDeRestitution);
  }, [noticeItems, restitutionModal, selection]);

  const onClickDelete = useCallback(
    async (e: MouseEvent<HTMLButtonElement>) => {
      const { noticeDeRestitutionId: noticeDeRestitutionId } = e.currentTarget.dataset;
      if (!noticeDeRestitutionId) return;

      const { isConfirmed } = await confirmation.waitForConfirmation({
        content: (
          <>
            <p>
              <FormattedMessage defaultMessage="Vous allez supprimer cette notice." />
            </p>
            <p>
              <FormattedMessage defaultMessage="Voulez-vous continuer?" />
            </p>
          </>
        ),
        title: formatMessage({ defaultMessage: `Confirmer la suppression` }),
      });

      if (!isConfirmed) return;

      mutateDeletion.mutate(
        { noticeDeRestitutionId },
        {
          onError: () =>
            toasts.error({
              description: formatMessage({
                defaultMessage: 'Réessayez et prévenez le support si cela persiste.',
              }),
              title: formatMessage({
                defaultMessage: 'La suppression de la notice a échoué',
              }),
            }),
        },
      );
    },
    [confirmation, formatMessage, mutateDeletion, toasts],
  );

  const selectedCount = noticeItems.filter((noticeDeRestitution) =>
    selection.has(noticeDeRestitution),
  ).length;

  if (isSuccess && noticeItems.length === 0) {
    return (
      <p className="text-md fr-ml-2v text-(--text-mention-grey)">
        <FormattedMessage defaultMessage="Il n'y a aucune notice à restituer." />
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-y-8">
      <ul className="fr-m-0 fr-p-0 grid list-none grid-cols-[auto_auto_auto_minmax(0,1fr)_auto]">
        {noticeItems.map((noticeDeRestitution) => {
          const {
            startTime: _,
            authoring,
            canRestituer,
            hasRemovedOrdresDuJour,
            isDraft,
            name,
            outdated,
            ...item
          } = noticeDeRestitution;

          return (
            <li
              className="fr-py-4v col-span-full grid grid-cols-subgrid items-center gap-x-8 border-x-0 border-t-0 border-b border-solid border-(--border-default-grey)"
              key={item.id}
            >
              <SelectionCheckbox
                ariaLabel={name}
                checked={selection.has(noticeDeRestitution)}
                disabled={!canRestituer}
                onChange={onCheckboxChange}
                value={item.id}
              />

              <span className="flex items-center gap-x-3">
                <FormationBadge
                  className="fr-mb-0 w-24 shrink-0 justify-center"
                  formation={item.formation}
                  small
                />

                <Badge
                  as="span"
                  className="fr-mb-0 h-6 shrink-0 rounded-full"
                  noIcon
                  severity={isDraft ? 'new' : 'success'}
                  small
                >
                  {isDraft ? (
                    <FormattedMessage defaultMessage="brouillon" />
                  ) : (
                    <FormattedMessage defaultMessage="validée" />
                  )}
                </Badge>
              </span>

              <span className="fr-px-2v flex items-center gap-x-2">
                {isDraft ? (
                  <span className="fr-link--icon-left fr-icon-file-text-line fr-icon--sm fr-text--sm fr-mb-0 text-(--text-disabled-grey)">
                    {name}
                  </span>
                ) : (
                  <LinkButton
                    data-notice-de-restitution-id={item.id}
                    disabled={openPdf.isPending}
                    iconId="fr-icon-file-text-line"
                    onClick={onClickOnNoticeDeRestitution}
                  >
                    {name}
                  </LinkButton>
                )}

                {outdated && (
                  <Badge as="span" className="fr-mb-0 h-6 shrink-0 rounded-full" severity="warning" small>
                    <FormattedMessage defaultMessage="À vérifier" />
                  </Badge>
                )}

                {hasRemovedOrdresDuJour && (
                  <Badge as="span" className="fr-mb-0 h-6 shrink-0 rounded-full" noIcon severity="info" small>
                    <FormattedMessage defaultMessage="ODJ retiré" />
                  </Badge>
                )}
              </span>

              <span className="whitespace-nowrap">
                <NoticeDeRestitutionAuthoring {...authoring} />
              </span>

              <span className="flex items-center justify-end gap-x-2">
                <IconLink
                  iconId={ACTION_ICONS.edit}
                  label={formatMessage({ defaultMessage: `Ouvrir la notice` })}
                  small
                  to={generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_PREVIEW, {
                    noticeDeRestitutionId: item.id,
                  })}
                />

                <IconButton
                  className="hover:text-(--text-default-error)"
                  data-notice-de-restitution-id={item.id}
                  iconId={ACTION_ICONS.delete}
                  label={formatMessage({
                    defaultMessage: `Supprimer la notice`,
                  })}
                  onClick={onClickDelete}
                  small
                />
              </span>
            </li>
          );
        })}
      </ul>

      <Button className="self-end" disabled={selectedCount === 0} onClick={restituer}>
        <FormattedMessage
          defaultMessage="{count, plural, =0 {Restituer} one {Restituer la notice} other {Restituer les {count} notices}}"
          values={{ count: selectedCount }}
        />
      </Button>
    </div>
  );
}
