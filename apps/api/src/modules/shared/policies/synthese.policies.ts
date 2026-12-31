import { isSecretariat, type RoleEnum } from '../role.enum';

import {
  type Impersonation,
  personalContentVisibility,
  type PersonalContentVisibility,
} from './personal-content.policies';

type SyntheseUser = { id: string; impersonation: Impersonation | undefined; role: RoleEnum };

export function canReadSynthese(
  synthese: { authorId: string | null; readerIds: readonly string[] },
  user: SyntheseUser,
): boolean {
  return canWriteSynthese(synthese, user) || syntheseVisibility(synthese, user) === 'VISIBLE';
}

export function syntheseVisibility(
  synthese: { readerIds: readonly string[] },
  user: SyntheseUser,
): PersonalContentVisibility | null {
  return synthese.readerIds.includes(user.id) ? personalContentVisibility(user) : null;
}

/** until someone writes it, a synthèse has no author and any secretariat membre may take it */
export function canWriteSynthese(
  synthese: { authorId: string | null },
  user: { id: string; role: RoleEnum },
): boolean {
  return synthese.authorId ? synthese.authorId === user.id : isSecretariat(user.role);
}
