import { magistratEmailsOf } from './magistrat-emails';

const attached = { email: 'claire.dubois@diplomatie.gouv.fr', id: 'attached-1' };

describe('magistratEmailsOf', () => {
  it('lists the LOLFI address first and then the attached ones', () => {
    expect(
      magistratEmailsOf({
        attached: [attached],
        professional: { email: 'claire.dubois@justice.fr', heldBy: null },
      }),
    ).toEqual([
      { attachedTo: null, email: 'claire.dubois@justice.fr', source: 'LOLFI' },
      { ...attached, source: 'FONDATION' },
    ]);
  });

  it('shows once the LOLFI address an administrator attached to the same magistrat', () => {
    expect(
      magistratEmailsOf({
        attached: [{ email: 'contact@justice.fr', id: 'attached-2' }],
        professional: { email: 'contact@justice.fr', heldBy: null },
      }),
    ).toEqual([{ email: 'contact@justice.fr', id: 'attached-2', source: 'FONDATION' }]);
  });

  it('names the other magistrat an administrator attached the LOLFI address to', () => {
    const heldBy = { id: 'magistrat-2', name: 'DUBOIS Claire' };

    expect(
      magistratEmailsOf({ attached: [], professional: { email: 'contact@justice.fr', heldBy } }),
    ).toEqual([{ attachedTo: heldBy, email: 'contact@justice.fr', source: 'LOLFI' }]);
  });

  it('lists only the attached addresses of a magistrat without LOLFI address', () => {
    expect(magistratEmailsOf({ attached: [attached], professional: null })).toEqual([
      { ...attached, source: 'FONDATION' },
    ]);
  });
});
