import { defineMessage } from 'react-intl';

// see ReportRepository.find in apps/api/src/modules/report: a file added to a report is refused with a 403
export const REPORT_LOCKED = defineMessage({
  defaultMessage: "La session a été archivée ou supprimée entre-temps : le rapport n'est plus modifiable.",
});
