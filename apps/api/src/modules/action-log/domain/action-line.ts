import { DateOnly } from '../../../utils/date-only';

import { type ActionTarget, targetIdOf } from './action-target';
import { isContinuous, type LoggedAction } from './logged-action';

export type ActionLine = {
  action: LoggedAction;
  at: Date;
  /** The administrator who acted while logged in as `userId` */
  impersonatorId: string | null;
  target: ActionTarget;
  userId: string;
};

/**
 * Who a line names for an action of a person an administrator may be logged in as. Ending that connection is the
 * administrator's own action, not one made in the person's place
 */
export function actorsOf(
  action: LoggedAction,
  user: { id: string; impersonatorId: string | null },
): Pick<ActionLine, 'impersonatorId' | 'userId'> {
  if (action === 'IMPERSONATION_ENDED' && user.impersonatorId)
    return { impersonatorId: null, userId: user.impersonatorId };

  return { impersonatorId: user.impersonatorId, userId: user.id };
}

/**
 * The saves of a continuous edit share one line per person, impersonator, action, target and day in Paris, which keeps
 * the time of the last one. An administrator logged in as someone never shares their line
 *
 * @returns null for an action made once
 */
export function groupKeyOf(line: ActionLine): string | null {
  if (!isContinuous(line.action)) return null;

  const { year, month, day } = DateOnly.fromInstantInParis(line.at).toJson();
  return [
    `${year}-${month}-${day}`,
    line.userId,
    line.impersonatorId ?? '',
    line.action,
    line.target.type,
    targetIdOf(line.target),
  ].join(':');
}
