import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { useToasts } from '@/shared/ui/toast';
import { formatDateOnly, type PlainDateOnly } from '@/utils/date-only.util';
import { ValidationError } from '@/utils/validation-error';
import { usePublishCallForApplicationsMutation } from '@queries/calls-for-applications.queries';

export function CallForApplicationsPublishButton(props: {
  callId: string;
  onPublished: () => void;
  publication: { deadline: PlainDateOnly; publishedOn: PlainDateOnly };
  type: string;
}) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const publish = usePublishCallForApplicationsMutation(props.callId);

  const confirmPublication = async () => {
    const { deadline, publishedOn } = props.publication;
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <>
          <p>
            <FormattedMessage
              defaultMessage="L'appel à candidatures {type} sera publié sur le site du CSM avec sa version signée et ses annexes. Vérifiez ses dates :"
              values={{ type: props.type }}
            />
          </p>
          <p className="fr-mb-0">
            <FormattedMessage
              defaultMessage="Date de publication : {date} (les candidats le verront à partir de ce jour)"
              values={{ date: formatDateOnly(publishedOn) }}
            />
            <br />
            <FormattedMessage
              defaultMessage="Date limite : {date}"
              values={{ date: formatDateOnly(deadline) }}
            />
          </p>
        </>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Publier' }) },
      title: formatMessage({ defaultMessage: "Publier l'appel à candidatures ?" }),
    });
    if (!isConfirmed) return;

    publish.mutate(props.publication, {
      onError: (error) =>
        toasts.error({
          description:
            ValidationError.messageOf(error) ??
            formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
          title: formatMessage({ defaultMessage: "L'appel à candidatures n'a pas été publié" }),
        }),
      onSuccess: () => {
        toasts.success({ title: formatMessage({ defaultMessage: "L'appel à candidatures a été publié" }) });
        props.onPublished();
      },
    });
  };

  return (
    <Button
      className="min-h-9! py-1.5!"
      disabled={publish.isPending}
      iconId={ACTION_ICONS.publish}
      onClick={() => void confirmPublication()}
      priority="primary"
      size="small"
    >
      <FormattedMessage defaultMessage="Publier" />
    </Button>
  );
}
