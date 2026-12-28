import { NotFoundException } from '@nestjs/common';

import { makeId } from '../../../utils/id';

import { ExcludedMemberJuridictions, Member, MemberMagistratsExcluded } from './member';

describe('Member', () => {
  it('should exclude a juridiction', () => {
    const member = Member.from({
      id: 'member-id',
      role: 'MEMBRE_COMMUN',
      juridictionIds: new Set([makeId('JuridictionId', 'TGI LYON')]),
    });

    member.excludeJuridictions(['TGI LYON']);

    const [message] = member.messages;
    expect(message).toBeInstanceOf(ExcludedMemberJuridictions);
    expect(message).toMatchObject({
      userId: 'member-id',
      juridictionIds: ['TGI LYON'],
    });
  });

  it('should allow a juridiction', () => {
    const member = Member.from({
      id: 'member-id',
      role: 'MEMBRE_COMMUN',
      juridictionIds: new Set(),
    });

    member.excludeJuridictions([]);

    const [message] = member.messages;
    expect(message).toBeInstanceOf(ExcludedMemberJuridictions);
    expect(message).toMatchObject({
      userId: 'member-id',
      juridictionIds: [],
    });
  });

  it('should throw, if a juridiction does not exist', () => {
    const member = Member.from({
      id: 'member-id',
      role: 'MEMBRE_COMMUN',
      juridictionIds: new Set(),
    });

    expect(() => member.excludeJuridictions(['TGI LYON'])).toThrow(NotFoundException);
  });

  describe('excluding magistrats', () => {
    const member = () => Member.from({ id: 'member-id', juridictionIds: new Set(), role: 'MEMBRE_COMMUN' });

    it('replaces the excluded magistrats, once each', () => {
      const excluding = member();

      excluding.excludeMagistrats({
        knownMagistratIds: new Set(['magistrat-1']),
        magistratIds: ['magistrat-1', 'magistrat-1'],
      });

      expect(excluding.messages).toEqual([new MemberMagistratsExcluded('member-id', ['magistrat-1'])]);
    });

    it('throws for an unknown magistrat', () => {
      expect(() =>
        member().excludeMagistrats({ knownMagistratIds: new Set(), magistratIds: ['magistrat-1'] }),
      ).toThrow(NotFoundException);
    });
  });
});
