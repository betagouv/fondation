import { defineMessage } from 'react-intl';

// see RapportRepository.find in apps/api/src/modules/rapport: a file added to a rapport is refused with a 403
export const RAPPORT_LOCKED = defineMessage({
  defaultMessage: "La session a été archivée ou supprimée entre-temps : le rapport n'est plus modifiable.",
});
