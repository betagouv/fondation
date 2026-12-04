import * as time from '../../../utils/time';
import { Clock } from '../clock';

/**
 * the CSM website sends an attachment before the application that cites it, and an edited application may cite another
 * one. The cleanup of the unused files purges an attachment no application cites, once received for longer than this
 */
const UNCITED_ATTACHMENT_RETENTION_MS = 7 * time.DAYS;

export function purgeUncitedAttachmentsBefore(clock: Clock): Date {
  return new Date(clock.now().getTime() - UNCITED_ATTACHMENT_RETENTION_MS);
}
