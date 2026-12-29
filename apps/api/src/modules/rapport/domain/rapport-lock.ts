import {
  type Impersonation,
  personalContentVisibility,
  type PersonalContentVisibility,
} from '../../shared/policies/personal-content.policies';
import { isSecretariat, type RoleEnum } from '../../shared/role.enum';

export const RapportLockEnum = {
  CLOSED_SESSION: 'CLOSED_SESSION',
  IMPERSONATION: 'IMPERSONATION',
} as const;
export type RapportLockEnum = (typeof RapportLockEnum)[keyof typeof RapportLockEnum];

/** a rapport is the work of its rapporteur: the admin impersonating them reads it without changing it */
export function rapportLock(
  session: { isOpen: boolean },
  user: { impersonation: Impersonation | undefined },
): RapportLockEnum | null {
  if (!session.isOpen) return 'CLOSED_SESSION';
  if (personalContentVisibility(user) === 'PRIVATE') return 'IMPERSONATION';

  return null;
}

/** null for the secretariat, who reads the rapport but not its attachments */
export function rapportAttachmentsVisibility(user: {
  impersonation: Impersonation | undefined;
  role: RoleEnum;
}): PersonalContentVisibility | null {
  return isSecretariat(user.role) ? null : personalContentVisibility(user);
}
