import { PublishableAffectations } from './affectations-publication';
import { publicationStatusOf } from './publication';

const BERNARD_ON_PROPOSITION_1 = { propositionId: 'proposition-1', rapporteurId: 'bernard' };
const ROCHE_ON_PROPOSITION_1 = { propositionId: 'proposition-1', rapporteurId: 'roche' };

const affectations = (...items: { propositionId: string; rapporteurId: string }[]) =>
  PublishableAffectations.from(items);

describe('publicationStatusOf the affectations', () => {
  it('waits for a first publication even without a rapporteur, as it opens the session to the membres', () => {
    expect(publicationStatusOf({ current: affectations(), published: null })).toBe('NEVER_PUBLISHED');
  });

  it('waits for a first publication once a rapporteur is affected', () => {
    expect(publicationStatusOf({ current: affectations(BERNARD_ON_PROPOSITION_1), published: null })).toBe(
      'NEVER_PUBLISHED',
    );
  });

  it('is still published when the draft came back to the published rapporteurs', () => {
    expect(
      publicationStatusOf({
        current: affectations(ROCHE_ON_PROPOSITION_1, BERNARD_ON_PROPOSITION_1),
        published: affectations(BERNARD_ON_PROPOSITION_1, ROCHE_ON_PROPOSITION_1),
      }),
    ).toBe('PUBLISHED');
  });

  it('tells the draft changed the rapporteurs since the publication', () => {
    expect(
      publicationStatusOf({
        current: affectations(ROCHE_ON_PROPOSITION_1),
        published: affectations(BERNARD_ON_PROPOSITION_1),
      }),
    ).toBe('UNPUBLISHED_CHANGES');
  });

  it('tells all the rapporteurs were removed since the publication', () => {
    expect(
      publicationStatusOf({ current: affectations(), published: affectations(BERNARD_ON_PROPOSITION_1) }),
    ).toBe('UNPUBLISHED_CHANGES');
  });
});
