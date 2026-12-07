import { FormattedMessage } from 'react-intl';

import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { AlertBanner, AlertBannerAction } from '@/shared/ui/alert-banner';
import { whoWrote } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';
import { useCallForApplicationsAttachmentsQuery } from '@queries/calls-for-applications.queries';

import { useOpenCallForApplicationsAttachment } from './CallForApplicationsAttachments';

export function CallForApplicationsDocumentSignedBanner(props: {
  callId: string;
  validation: { at: string; by: { id: string; name: string } | null } | null;
}) {
  const { validation } = props;
  const dateAndTime = useDateAndTime();
  const { user } = useUser();
  const attachments = useCallForApplicationsAttachmentsQuery(props.callId);
  const opening = useOpenCallForApplicationsAttachment(props.callId);
  const signed = attachments.data?.signedDocument;

  return (
    <AlertBanner
      className="justify-center px-4 py-3 text-center"
      icon="fr-icon-info-fill"
      message={
        validation ? (
          <FormattedMessage
            defaultMessage="Le document a été validé le {date}{who, select, self { par vous} someone { par {writer}} other {}} puis signé."
            values={{
              date: dateAndTime(validation.at).date,
              who: whoWrote({ currentUserId: user?.id, writer: validation.by }),
              writer: validation.by?.name,
            }}
          />
        ) : (
          <FormattedMessage defaultMessage="Le document est signé." />
        )
      }
      tone="info"
    >
      {signed && (
        <AlertBannerAction disabled={opening.isPending} inline onClick={() => void opening.open(signed)}>
          <FormattedMessage defaultMessage="Voir la version signée" />
        </AlertBannerAction>
      )}
    </AlertBanner>
  );
}
