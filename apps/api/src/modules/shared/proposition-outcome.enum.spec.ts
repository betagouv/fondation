import {
  PropositionOutcome,
  PropositionOutcomeRequiresComment,
  UnknownPropositionOutcome,
  type PropositionOutcomeEnum,
} from './proposition-outcome.enum';

describe('PropositionOutcome', () => {
  it('should throw when no comment is provided, while requiring one', () => {
    expect(() =>
      PropositionOutcome.from({
        comment: null,
        outcome: 'NON_VALIDATED' satisfies PropositionOutcomeEnum,
      }),
    ).toThrow(PropositionOutcomeRequiresComment);
  });

  it('should consider an empty comment as null', () => {
    expect(() =>
      PropositionOutcome.from({
        comment: '  ',
        outcome: 'NON_VALIDATED' satisfies PropositionOutcomeEnum,
      }),
    ).toThrow(PropositionOutcomeRequiresComment);
  });

  it('should throw, when the provided outcome is unknown', () => {
    expect(() => PropositionOutcome.from({ comment: null, outcome: 'unknown' })).toThrow(
      UnknownPropositionOutcome,
    );
  });

  it('should parse a string and comment to an outcome', () => {
    const outcome = PropositionOutcome.from({
      comment: 'this is a comment',
      outcome: 'VALIDATED' satisfies PropositionOutcomeEnum,
    });

    expect(outcome.outcome).toBe('VALIDATED');
    expect(outcome.comment).toBe('this is a comment');
  });

  it('should allow an empty comment', () => {
    const outcome = PropositionOutcome.from({
      comment: ' ',
      outcome: 'VALIDATED' satisfies PropositionOutcomeEnum,
    });

    expect(outcome.comment).toBeNull();
  });

  describe('commentSeenBy', () => {
    it.each(['SECRETARIAT_GENERAL'] as const)('shows the comment to %s', (role) => {
      expect(PropositionOutcome.commentSeenBy({ comment: 'a comment', role })).toBe('a comment');
    });

    it.each(['MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE'] as const)(
      'hides the comment from %s',
      (role) => {
        expect(PropositionOutcome.commentSeenBy({ comment: 'a comment', role })).toBeNull();
      },
    );
  });

  describe('statusOf', () => {
    it.each(PropositionOutcome.finalOutcomes())('considers %s as final', (outcome) => {
      expect(PropositionOutcome.statusOf(outcome)).toBe('FINAL');
    });

    it.each(PropositionOutcome.nonFinalOutcomes())('considers %s as pending', (outcome) => {
      expect(PropositionOutcome.statusOf(outcome)).toBe('PENDING');
    });
  });

  describe('isFinal', () => {
    it('does not consider a proposition without outcome as final', () => {
      expect(PropositionOutcome.isFinal(null)).toBe(false);
    });

    it.each(PropositionOutcome.finalOutcomes())('considers %s as final', (outcome) => {
      expect(PropositionOutcome.isFinal(outcome)).toBe(true);
    });

    it.each(PropositionOutcome.nonFinalOutcomes())('does not consider %s as final', (outcome) => {
      expect(PropositionOutcome.isFinal(outcome)).toBe(false);
    });
  });

  describe('commentRequired', () => {
    it('requires a comment for an unfavorable outcome', () => {
      expect(PropositionOutcome.commentRequired('NON_VALIDATED')).toBe(true);
    });

    it.each([
      'VALIDATED',
      'SUSPENDED',
      'REMOVED',
      'WITHDRAWN',
      'WAITING_DSJ',
    ] satisfies PropositionOutcomeEnum[])('leaves the comment optional for %s', (outcome) => {
      expect(PropositionOutcome.commentRequired(outcome)).toBe(false);
    });
  });

  describe('selectableOutcomes', () => {
    it('exposes every outcome in selection order with its label and comment requirement', () => {
      const outcomes = PropositionOutcome.selectableOutcomes('PARQUET');

      expect(outcomes).toEqual([
        { commentRequired: false, label: 'avis favorable', value: 'VALIDATED' },
        { commentRequired: true, label: 'avis défavorable', value: 'NON_VALIDATED' },
        { commentRequired: false, label: 'sursis à statuer', value: 'SUSPENDED' },
        { commentRequired: false, label: 'en attente complément DSJ', value: 'WAITING_DSJ' },
        { commentRequired: false, label: 'retrait (désistement)', value: 'WITHDRAWN' },
        { commentRequired: false, label: 'retrait', value: 'REMOVED' },
      ]);
    });

    it('labels the decision outcomes according to the formation', () => {
      const outcomes = PropositionOutcome.selectableOutcomes('SIEGE');

      expect(outcomes[0]).toEqual({ commentRequired: false, label: 'avis conforme', value: 'VALIDATED' });
      expect(outcomes[1]).toEqual({
        commentRequired: true,
        label: 'avis non conforme',
        value: 'NON_VALIDATED',
      });
    });
  });
});
