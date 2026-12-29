export const NON_DEPORTABLE_REASONS = ['REPORTER'] as const;

export type NonDeportableReasonEnum = (typeof NON_DEPORTABLE_REASONS)[number];

export type NonDeportableMember = { id: string; reason: NonDeportableReasonEnum };

export type FileReporters = { latestIds: ReadonlySet<string>; publishedIds: ReadonlySet<string> };

export const NON_AFFECTABLE_REASONS = ['DEPORTE', 'EXCLUDED_MAGISTRAT'] as const;

export type NonAffectableReasonEnum = (typeof NON_AFFECTABLE_REASONS)[number];

export type NonAffectableMember = { id: string; reason: NonAffectableReasonEnum };

export const REPORTER_WARNING_REASONS = ['EXCLUDED_MAGISTRAT'] as const;

export type ReporterWarningReasonEnum = (typeof REPORTER_WARNING_REASONS)[number];

export type ReporterWarning = { id: string; reason: ReporterWarningReasonEnum };

type FileAffectability = {
  /** the reporters of the latest version */
  assignedIds: ReadonlySet<string>;
  deporteIds: ReadonlySet<string>;
  magistratExcludedIds: ReadonlySet<string>;
};

/**
 * the mirror of nonDeportableMembers: a membre déporté on a file, or who excluded its proposed
 * magistrat, never becomes its reporter; a déport says more, so it wins when both apply. A reporter
 * in place keeps the file when they exclude its magistrat afterwards, until the secretariat removes
 * them, but nobody keeps a file they are déporté on
 */
export function nonAffectableMembers(file: FileAffectability): NonAffectableMember[] {
  return [
    ...[...file.deporteIds].map((id) => ({ id, reason: 'DEPORTE' as const })),
    ...[...file.magistratExcludedIds.difference(file.deporteIds).difference(file.assignedIds)].map((id) => ({
      id,
      reason: 'EXCLUDED_MAGISTRAT' as const,
    })),
  ];
}

/** the reporters in place the secretariat is warned about, who keep the file until removed */
export function reporterWarnings(file: Omit<FileAffectability, 'deporteIds'>): ReporterWarning[] {
  return [...file.magistratExcludedIds.intersection(file.assignedIds)].map((id) => ({
    id,
    reason: 'EXCLUDED_MAGISTRAT',
  }));
}

/** the reporters an affectation names that the file refuses */
export function refusedReporters(
  file: FileAffectability & { reporterIds: readonly string[] },
): NonAffectableMember[] {
  const reporterIds = new Set(file.reporterIds);
  return nonAffectableMembers(file).filter(({ id }) => reporterIds.has(id));
}

/**
 * a published reporter keeps their report until a version without them is published,
 * and a reporter of the latest version becomes one once it is
 */
export function nonDeportableMembers(reporters: FileReporters): NonDeportableMember[] {
  return [...reporters.publishedIds.union(reporters.latestIds)].map((id) => ({ id, reason: 'REPORTER' }));
}
