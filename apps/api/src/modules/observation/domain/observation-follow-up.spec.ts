import {
  ObservationFollowUp,
  ObservationFollowUpRequiresComment,
  UnknownObservationFollowUp,
} from './observation-follow-up';

describe('ObservationFollowUp', () => {
  it('should throw if follow-up status requires comment and none is provided', () => {
    expect(() => ObservationFollowUp.from({ comment: null, followUp: 'INTERESTING' })).toThrow(
      ObservationFollowUpRequiresComment,
    );
  });

  it('should throw if follow-up status is unknown', () => {
    expect(() => ObservationFollowUp.from({ comment: null, followUp: 'UNKNOWN' })).toThrow(
      UnknownObservationFollowUp,
    );
  });

  it('should store a follow-up status and comment', () => {
    const { status, comment } = ObservationFollowUp.from({
      comment: '   this is a comment   ',
      followUp: 'INTERESTING',
    });

    expect(status).toBe('INTERESTING');
    expect(comment).toBe('this is a comment');
  });
});
