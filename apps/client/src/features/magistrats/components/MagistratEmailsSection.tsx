import clsx from 'clsx';
import { useId, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { useIsAdmin } from '@/features/auth/hooks/roles.hook';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { IconButton } from '@/shared/ui/icon-button';
import { LoadFailure } from '@/shared/ui/load-failure';
import { focusOnceModalsClosed } from '@/shared/ui/modal';
import { useToasts } from '@/shared/ui/toast';
import { Tooltip } from '@/shared/ui/tooltip';
import { getMagistratDetailsPath } from '@/utils/route-path.utils';
import { whoWrote } from '@/utils/user.utils';
import { ValidationError } from '@/utils/validation-error';
import { useUser } from '@queries/auth.queries';
import {
  type MagistratAttachedEmail,
  type MagistratEmail,
  useDetachMagistratEmailMutation,
  useMagistratEmailsQuery,
} from '@queries/magistrats.queries';

export function MagistratEmailsSection(props: { magistratId: string; magistratName: string }) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const emails = useMagistratEmailsQuery(props);
  const emailCount = emails.data?.length ?? 0;
  const professional = emails.data?.find((email) => email.source === 'LOLFI');
  const detach = useDetachMagistratEmailMutation(props);
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);

  const confirmDetachment = async (email: MagistratAttachedEmail) => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <p className="fr-mb-0">
          <FormattedMessage
            defaultMessage="Le site du CSM ne reconnaîtra plus {name} à l'adresse {email}."
            values={{ email: <strong>{email.email}</strong>, name: props.magistratName }}
          />
        </p>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Détacher' }) },
      title: formatMessage({ defaultMessage: "Détacher l'adresse ?" }),
    });
    if (!isConfirmed) return;

    detach.mutate(email.id, {
      onError: (error) =>
        toasts.error({
          description:
            ValidationError.messageOf(error) ??
            formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
          title: formatMessage({ defaultMessage: "L'adresse n'a pas été détachée" }),
        }),
      onSuccess: () => {
        toasts.success({ title: formatMessage({ defaultMessage: "L'adresse a été détachée" }) });
        // the button detached leaves with its row
        focusOnceModalsClosed(() => titleRef.current);
      },
    });
  };

  if (emails.isLoading) {
    return (
      <p className="fr-mb-2v">
        <FormattedMessage defaultMessage="Chargement..." />
      </p>
    );
  }

  if (emails.isError) {
    return (
      <div className="fr-mb-2v">
        <LoadFailure
          isRetrying={emails.isFetching}
          message={<FormattedMessage defaultMessage="Les adresses email n'ont pas pu être chargées" />}
          onRetry={() => void emails.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="fr-mb-2v">
      <div className={clsx(emailCount <= 1 && 'flex items-center gap-1')}>
        <h3
          className={clsx(
            'flex min-h-8 items-center text-base font-bold text-(--text-default-grey)',
            emailCount <= 1 ? 'fr-m-0' : 'fr-mb-1v',
          )}
          id={titleId}
          ref={titleRef}
          tabIndex={-1}
        >
          <FormattedMessage
            defaultMessage="{count, plural, =0 {Email} one {Email} other {Adresses email}}"
            values={{ count: emailCount }}
          />
        </h3>
        {emailCount ? (
          <ul aria-labelledby={titleId} className="m-0 flex min-w-0 grow list-none flex-col p-0">
            {emails.data?.map((email) =>
              email.source === 'LOLFI' ? (
                <LolfiEmailItem email={email} key={email.email} />
              ) : (
                <AttachedEmailItem
                  disabled={detach.isPending}
                  email={email}
                  key={email.id}
                  onDetach={() => void confirmDetachment(email)}
                />
              ),
            )}
          </ul>
        ) : (
          <p className="fr-mb-0">-</p>
        )}
      </div>
      {professional?.attachedTo ? (
        <p className="fr-mt-1v fr-mb-0 text-sm text-(--text-mention-grey)">
          <FormattedMessage
            defaultMessage="L'adresse {email} est rattachée à {name} pour le site du CSM"
            values={{
              email: professional.email,
              name: (
                <Link
                  className="fr-link fr-link--sm fr-icon-account-circle-fill fr-link--icon-left before:mr-0.5!"
                  to={getMagistratDetailsPath({ context: 'sg', magistratId: professional.attachedTo.id })}
                >
                  {professional.attachedTo.name}
                </Link>
              ),
            }}
          />
        </p>
      ) : null}
    </div>
  );
}

function LolfiEmailItem(props: { email: Extract<MagistratEmail, { source: 'LOLFI' }> }) {
  const { formatMessage } = useIntl();

  return (
    <EmailItem
      email={props.email.email}
      origin={formatMessage({ defaultMessage: 'Enregistrée dans LOLFI' })}
    />
  );
}

function AttachedEmailItem(props: {
  disabled: boolean;
  email: MagistratAttachedEmail;
  onDetach: () => void;
}) {
  const { formatDate, formatMessage } = useIntl();
  const { user } = useUser();
  const canDetach = useIsAdmin();
  const { email } = props;

  return (
    <EmailItem
      email={email.email}
      origin={formatMessage(
        {
          defaultMessage:
            'Rattachée dans Fondation le {date}{who, select, self { par vous} someone { par {name}} other {}} pour le site du CSM',
        },
        {
          date: formatDate(email.attachedAt, { format: 'zonedDateShort' }),
          name: email.attachedBy?.name,
          who: whoWrote({ currentUserId: user?.id, writer: email.attachedBy }),
        },
      )}
    >
      {canDetach ? (
        <IconButton
          disabled={props.disabled}
          iconId="fr-icon-delete-line"
          label={formatMessage({ defaultMessage: 'Détacher {email}' }, { email: email.email })}
          onClick={props.onDetach}
          small
        />
      ) : null}
    </EmailItem>
  );
}

function EmailItem(props: { children?: React.ReactNode; email: string; origin: string }) {
  return (
    <li className="flex min-h-8 items-center gap-3 p-0">
      <Tooltip className="min-w-0 wrap-break-word" focusable label={props.origin}>
        {props.email}
      </Tooltip>
      {props.children ? <span className="ml-auto flex shrink-0 items-center">{props.children}</span> : null}
    </li>
  );
}
