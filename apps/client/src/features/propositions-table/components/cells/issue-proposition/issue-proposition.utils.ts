import type { SessionIssue } from '@/features/propositions-table/context/propositions-table.context';
import type { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';

export function issueRequiresComment(
  issues: readonly SessionIssue[],
  issue: IssuePropositionEnum | null,
): boolean {
  return issues.some(({ value, commentRequired }) => value === issue && commentRequired);
}

export function sessionIssueLabel(
  issues: readonly SessionIssue[],
  issue: IssuePropositionEnum,
): string | undefined {
  return issues.find(({ value }) => value === issue)?.label;
}
