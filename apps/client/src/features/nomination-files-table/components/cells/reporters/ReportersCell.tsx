import { excludedJuridictionConflictsOf } from '@/features/nomination-files-table/context/member-excluded-juridictions';
import { useReporterWarnings } from '@/features/nomination-files-table/context/reporter-warnings';
import { useExcludedJuridictionTitles } from '@/features/nomination-files-table/hooks/useExcludedJuridictionTitles';
import { ReporterTagList } from '@/shared/components/reporter-tag';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

export function ReportersCell(props: { dossier: SessionNominationFile }) {
  const conflicts = excludedJuridictionConflictsOf(
    props.dossier,
    props.dossier.reporters.map(({ id }) => id),
  );
  const excludedTitleByReporterId = useReporterWarnings(
    props.dossier,
    useExcludedJuridictionTitles(conflicts),
  );

  const reporters = props.dossier.reporters.map((reporter) => ({
    ...reporter,
    excludedTitle: excludedTitleByReporterId.get(reporter.id),
  }));

  if (props.dossier.reporters.length === 0) return '-';

  return (
    <div className="flex items-center">
      <ReporterTagList reporters={reporters} />
    </div>
  );
}
