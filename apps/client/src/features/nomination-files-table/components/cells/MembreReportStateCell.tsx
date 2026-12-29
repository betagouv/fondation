import { useMembreReports } from '../../context/membre-reports.context';
import { ReportStateTag } from '@/shared/components/report-state-tag';

export function MembreReportStateCell(props: { nominationFileId: string }) {
  const membreReports = useMembreReports();
  const report = membreReports.reportFor(props.nominationFileId);

  if (!report) return <>-</>;

  return <ReportStateTag state={report.state} />;
}
