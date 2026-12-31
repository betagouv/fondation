import { NotFoundException } from '@nestjs/common';
import { mock, type MockProxy } from 'vitest-mock-extended';

import type { JuridictionDelegate } from '../../../../generated/prisma/models';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';

import { CommentedPosteFinder } from './commented-poste.finder';
import type { HeldPoste, HeldPosteFinder, LeftPoste } from './held-poste.finder';

const HELD: HeldPoste = {
  birthDate: null,
  civility: null,
  installationDate: null,
  juridictionId: 'TJ  GRASSE',
  magistratTenure: 'CURRENT',
  posteId: 7,
  watched: 'PRESIDENT_TRIBUNAL_JUDICIAIRE',
};

describe('CommentedPosteFinder', () => {
  let heldPostes: MockProxy<HeldPosteFinder>;
  let ofJuridiction: (juridictionId: string) => Promise<unknown>;
  let ofMagistrat: () => Promise<unknown>;
  let prisma: {
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    juridiction: MockProxy<JuridictionDelegate>;
  };

  beforeEach(async () => {
    heldPostes = mock();
    prisma = { $transaction: (fn) => fn(prisma), juridiction: mock() };
    const { db, inTransaction } = await transactionalTest(prisma);
    const finder = new CommentedPosteFinder(new Clock(), db, heldPostes);

    ofJuridiction = (juridictionId) => inTransaction(() => finder.ofJuridiction({ juridictionId }));
    ofMagistrat = () => inTransaction(() => finder.ofMagistrat({ magistratId: 'magistrat', posteId: 7 }));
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

  it.each<[string, HeldPoste | LeftPoste]>([
    ['a magistrat', { ...HELD, juridictionId: 'CC  PARIS', watched: 'CONSEILLER' }],
    ['a former magistrat', { juridictionId: 'CC  PARIS', magistratTenure: 'FORMER', watched: 'CONSEILLER' }],
  ])('gives %s of the Cour de cassation a comment of their own', async (_, poste) => {
    heldPostes.byMagistrat.mockResolvedValue(poste);

    await expect(ofMagistrat()).resolves.toEqual({ magistratId: 'magistrat', posteId: 7 });
  });

  it('gives the head of a juridiction the comment of their juridiction', async () => {
    heldPostes.byMagistrat.mockResolvedValue(HELD);

    await expect(ofMagistrat()).resolves.toEqual({ juridictionId: 'TJ  GRASSE' });
  });
});
