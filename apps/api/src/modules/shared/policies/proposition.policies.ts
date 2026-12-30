import type { Writer } from '../../../utils/user.util';
import { PropositionLockEnum } from '../proposition-lock.enum';
import { PropositionOutcome, PropositionOutcomeEnum } from '../proposition-outcome.enum';
import { isSecretariat, type RoleEnum } from '../role.enum';

import { isJuridictionSheetExpected } from './juridiction-sheet.policy';
import {
  type Impersonation,
  personalContentVisibility,
  type PersonalContentVisibility,
} from './personal-content.policies';

export function propositionLock(
  proposition: { isRestitue: boolean },
  session: { isArchived: boolean },
): PropositionLockEnum | null {
  if (session.isArchived) return 'ARCHIVED_SESSION';
  if (proposition.isRestitue) return 'RESTITUE';

  return null;
}

export function canScheduleAudition(
  proposition: { outcome: PropositionOutcomeEnum | null },
  session: { isArchived: boolean },
): boolean {
  return !session.isArchived && PropositionOutcome.allowsAudition(proposition.outcome);
}

/** any change the secretariat makes to a proposition, from updating the membres déportés to managing its attachments */
export function canUpdateProposition(
  proposition: { lockedReason: PropositionLockEnum | null },
  user: { role: RoleEnum },
): boolean {
  return isSecretariat(user.role) && !proposition.lockedReason;
}

/** the secretariat is asked for a juridiction sheet until it attaches one or hides the alert */
export function juridictionSheetRequired(
  proposition: {
    alertHidden: boolean;
    hasJuridictionSheet: boolean;
    lockedReason: PropositionLockEnum | null;
    targetedPoste: string | null;
  },
  user: { role: RoleEnum },
): boolean {
  return (
    canUpdateProposition(proposition, user) &&
    !proposition.alertHidden &&
    !proposition.hasJuridictionSheet &&
    isJuridictionSheetExpected(proposition.targetedPoste)
  );
}

export function membreMemoVisibility(
  proposition: { rapporteurIds: readonly string[] },
  user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
): PersonalContentVisibility | null {
  if (isSecretariat(user.role) || proposition.rapporteurIds.includes(user.id)) return null;

  return personalContentVisibility(user);
}

/** the membres read the SG complement as the secretariat's: they see when it changed, not who changed it */
export function sgCommentChangeSeenBy(
  change: { at: string; by: Writer },
  user: { role: RoleEnum },
): { at: string; by: Writer } {
  return isSecretariat(user.role) ? change : { ...change, by: null };
}
