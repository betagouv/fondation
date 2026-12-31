import { NotFoundException } from '@nestjs/common';

import { makeId } from '../../../utils/id';

import { ExcludedMembreJuridictions, Membre, MembreMagistratsExcluded } from './membre';

describe('Membre', () => {
  it('should exclude a juridiction', () => {
    const membre = Membre.from({
      id: 'membre-id',
      juridictionIds: new Set([makeId('JuridictionId', 'TGI LYON')]),
      role: 'MEMBRE_COMMUN',
    });

    membre.excludeJuridictions(['TGI LYON']);

    const [message] = membre.messages;
    expect(message).toBeInstanceOf(ExcludedMembreJuridictions);
    expect(message).toMatchObject({
      juridictionIds: ['TGI LYON'],
      userId: 'membre-id',
    });
  });

  it('should allow a juridiction', () => {
    const membre = Membre.from({
      id: 'membre-id',
      juridictionIds: new Set(),
      role: 'MEMBRE_COMMUN',
    });

    membre.excludeJuridictions([]);

    const [message] = membre.messages;
    expect(message).toBeInstanceOf(ExcludedMembreJuridictions);
    expect(message).toMatchObject({
      juridictionIds: [],
      userId: 'membre-id',
    });
  });

  it('should throw, if a juridiction does not exist', () => {
    const membre = Membre.from({
      id: 'membre-id',
      juridictionIds: new Set(),
      role: 'MEMBRE_COMMUN',
    });

    expect(() => membre.excludeJuridictions(['TGI LYON'])).toThrow(NotFoundException);
  });

  describe('excluding magistrats', () => {
    const membre = () => Membre.from({ id: 'membre-id', juridictionIds: new Set(), role: 'MEMBRE_COMMUN' });

    it('replaces the excluded magistrats, once each', () => {
      const excluding = membre();

      excluding.excludeMagistrats({
        knownMagistratIds: new Set(['magistrat-1']),
        magistratIds: ['magistrat-1', 'magistrat-1'],
      });

      expect(excluding.messages).toEqual([new MembreMagistratsExcluded('membre-id', ['magistrat-1'])]);
    });

    it('throws for an unknown magistrat', () => {
      expect(() =>
        membre().excludeMagistrats({ knownMagistratIds: new Set(), magistratIds: ['magistrat-1'] }),
      ).toThrow(NotFoundException);
    });
  });
});
