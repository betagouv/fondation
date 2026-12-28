import { NotFoundException } from '@nestjs/common';
import { mock, type MockProxy } from 'vitest-mock-extended';

import type { JuridictionDelegate } from '../../../../generated/prisma/models';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';

import { CommentedPositionFinder } from './commented-position.finder';
import type { HeldPosition, HeldPositionFinder } from './held-position.finder';

const HELD: HeldPosition = {
  birthDate: null,
  civility: null,
  installationDate: null,
  juridictionId: 'TJ  GRASSE',
  positionId: 7,
  watched: 'TRIBUNAL_JUDICIAIRE_PRESIDENT',
};

describe('CommentedPositionFinder', () => {
  let heldPositions: MockProxy<HeldPositionFinder>;
  let ofJuridiction: (juridictionId: string) => Promise<unknown>;
  let ofHolder: (magistratId: string) => Promise<unknown>;
  let prisma: {
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    juridiction: MockProxy<JuridictionDelegate>;
  };

  beforeEach(async () => {
    heldPositions = mock();
    prisma = { $transaction: (fn) => fn(prisma), juridiction: mock() };
    const { db, inTransaction } = await transactionalTest(prisma);
    const finder = new CommentedPositionFinder(new Clock(), db, heldPositions);

    ofJuridiction = (juridictionId) => inTransaction(() => finder.ofJuridiction({ juridictionId }));
    ofHolder = (magistratId) => inTransaction(() => finder.ofHolder({ magistratId }));
  });

  it('does not find a juridiction that no table lists', async () => {
    prisma.juridiction.findUnique.mockResolvedValue({ dateSuppression: null, typeJur: 'CC' } as never);

    await expect(ofJuridiction('CC  PARIS')).rejects.toThrow(NotFoundException);
  });

  it('does not find a removed juridiction', async () => {
    prisma.juridiction.findUnique.mockResolvedValue({
      dateSuppression: new Date('2011-03-31'),
      typeJur: 'TJ',
    } as never);

    await expect(ofJuridiction('TJ  MAMOUDZOU')).rejects.toThrow(NotFoundException);
  });

  it('does not find an unknown juridiction', async () => {
    prisma.juridiction.findUnique.mockResolvedValue(null);

    await expect(ofJuridiction('TJ  NULLE PART')).rejects.toThrow(NotFoundException);
  });

  it('finds a juridiction whose head a table lists', async () => {
    prisma.juridiction.findUnique.mockResolvedValue({ dateSuppression: null, typeJur: 'TJ' } as never);

    await expect(ofJuridiction('TJ  GRASSE')).resolves.toEqual({ juridictionId: 'TJ  GRASSE' });
  });

  it('gives a holder of the Cour de cassation a comment of their own', async () => {
    heldPositions.byHolder.mockResolvedValue({ ...HELD, juridictionId: 'CC  PARIS', watched: 'COUNSELLOR' });

    await expect(ofHolder('magistrat')).resolves.toEqual({ magistratId: 'magistrat', positionId: 7 });
  });

  it('gives the head of a juridiction the comment of their juridiction', async () => {
    heldPositions.byHolder.mockResolvedValue(HELD);

    await expect(ofHolder('magistrat')).resolves.toEqual({ juridictionId: 'TJ  GRASSE' });
  });
});
