import { recognisesThroughAttachment } from './attached-magistrat-email';

describe('recognisesThroughAttachment', () => {
  it('recognises an active magistrat only', () => {
    expect([
      recognisesThroughAttachment({ status: 'ACTIVE' }),
      recognisesThroughAttachment({ status: 'INACTIVE' }),
    ]).toEqual([true, false]);
  });
});
