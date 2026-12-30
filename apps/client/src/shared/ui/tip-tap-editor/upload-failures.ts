import { defineMessage, type MessageDescriptor } from 'react-intl';

import type { FailureReason } from '@/shared/hooks/useRequestFailure';

export type UploadFailures = Readonly<Partial<Record<FailureReason, MessageDescriptor>>>;

// the API refuses a file too heavy and another format alike: see AttachScreenshotsDto, AttachMembreCommentScreenshotsDto and IncludeFilesInSyntheseContentDto in apps/api
const REFUSED = defineMessage({
  defaultMessage: "Une capture d'écran pèse 5 Mo au plus, au format {formats}.",
});

/** what the editor tells when an image of a rapport, a synthèse or an observation comment is refused */
export const SCREENSHOT_FAILURES: UploadFailures = {
  refused: REFUSED,
  timeout: defineMessage({ defaultMessage: 'Le serveur a mis trop de temps à répondre.' }),
  tooLarge: REFUSED,
};
