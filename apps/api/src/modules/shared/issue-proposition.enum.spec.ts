import {
  IssueProposition,
  IssuePropositionRequiresComment,
  UnknownIssueProposition,
  type IssuePropositionEnum,
} from './issue-proposition.enum';

describe('IssueProposition', () => {
  it('should throw when no comment is provided, while requiring one', () => {
    expect(() =>
      IssueProposition.from({
        comment: null,
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' satisfies IssuePropositionEnum,
      }),
    ).toThrow(IssuePropositionRequiresComment);
  });

  it('should consider an empty comment as null', () => {
    expect(() =>
      IssueProposition.from({
        comment: '  ',
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' satisfies IssuePropositionEnum,
      }),
    ).toThrow(IssuePropositionRequiresComment);
  });

  it('should throw, when the provided issue is unknown', () => {
    expect(() => IssueProposition.from({ comment: null, issue: 'unknown' })).toThrow(UnknownIssueProposition);
  });

  it('should parse a string and comment to an issue', () => {
    const issue = IssueProposition.from({
      comment: 'this is a comment',
      issue: 'AVIS_CONFORME_OU_FAVORABLE' satisfies IssuePropositionEnum,
    });

    expect(issue.issue).toBe('AVIS_CONFORME_OU_FAVORABLE');
    expect(issue.comment).toBe('this is a comment');
  });

  it('should allow an empty comment', () => {
    const issue = IssueProposition.from({
      comment: ' ',
      issue: 'AVIS_CONFORME_OU_FAVORABLE' satisfies IssuePropositionEnum,
    });

    expect(issue.comment).toBeNull();
  });

  describe('commentSeenBy', () => {
    it.each(['SECRETARIAT_GENERAL'] as const)('shows the comment to %s', (role) => {
      expect(IssueProposition.commentSeenBy({ comment: 'a comment', role })).toBe('a comment');
    });

    it.each(['MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE'] as const)(
      'hides the comment from %s',
      (role) => {
        expect(IssueProposition.commentSeenBy({ comment: 'a comment', role })).toBeNull();
      },
    );
  });

  describe('statusOf', () => {
    it.each(IssueProposition.finalIssues())('considers %s as final', (issue) => {
      expect(IssueProposition.statusOf(issue)).toBe('FINAL');
    });

    it.each(IssueProposition.nonFinalIssues())('considers %s as pending', (issue) => {
      expect(IssueProposition.statusOf(issue)).toBe('PENDING');
    });
  });

  describe('isFinal', () => {
    it('does not consider a proposition without issue as final', () => {
      expect(IssueProposition.isFinal(null)).toBe(false);
    });

    it.each(IssueProposition.finalIssues())('considers %s as final', (issue) => {
      expect(IssueProposition.isFinal(issue)).toBe(true);
    });

    it.each(IssueProposition.nonFinalIssues())('does not consider %s as final', (issue) => {
      expect(IssueProposition.isFinal(issue)).toBe(false);
    });
  });

  describe('commentRequired', () => {
    it('requires a comment for an unfavorable issue', () => {
      expect(IssueProposition.commentRequired('AVIS_NON_CONFORME_OU_DEFAVORABLE')).toBe(true);
    });

    it.each([
      'AVIS_CONFORME_OU_FAVORABLE',
      'SURSIS_A_STATUER',
      'RETRAIT',
      'DESISTEMENT',
      'ATTENTE_COMPLEMENT_DSJ',
    ] satisfies IssuePropositionEnum[])('leaves the comment optional for %s', (issue) => {
      expect(IssueProposition.commentRequired(issue)).toBe(false);
    });
  });

  describe('selectableIssues', () => {
    it('exposes every issue in selection order with its label and comment requirement', () => {
      const issues = IssueProposition.selectableIssues('PARQUET');

      expect(issues).toEqual([
        { commentRequired: false, label: 'avis favorable', value: 'AVIS_CONFORME_OU_FAVORABLE' },
        { commentRequired: true, label: 'avis défavorable', value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' },
        { commentRequired: false, label: 'sursis à statuer', value: 'SURSIS_A_STATUER' },
        { commentRequired: false, label: 'en attente complément DSJ', value: 'ATTENTE_COMPLEMENT_DSJ' },
        { commentRequired: false, label: 'retrait (désistement)', value: 'DESISTEMENT' },
        { commentRequired: false, label: 'retrait', value: 'RETRAIT' },
      ]);
    });

    it('labels the decision issues according to the formation', () => {
      const issues = IssueProposition.selectableIssues('SIEGE');

      expect(issues[0]).toEqual({
        commentRequired: false,
        label: 'avis conforme',
        value: 'AVIS_CONFORME_OU_FAVORABLE',
      });
      expect(issues[1]).toEqual({
        commentRequired: true,
        label: 'avis non conforme',
        value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
      });
    });
  });
});
