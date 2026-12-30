import { PropositionOutcome } from '../proposition-outcome.enum';

import {
  canScheduleAudition,
  canUpdateProposition,
  juridictionSheetRequired,
  membreMemoVisibility,
  propositionLock,
  sgCommentChangeSeenBy,
} from './proposition.policies';

describe('propositionLock', () => {
  describe('given a non-archived session', () => {
    const session = { isArchived: false };

    it('leaves a proposition open while it has not been restituée', () => {
      expect(propositionLock({ isRestitue: false }, session)).toBeNull();
    });

    it('locks a proposition already acted in a restituted procès-verbal', () => {
      expect(propositionLock({ isRestitue: true }, session)).toBe('RESTITUE');
    });
  });

  describe('given an archived session', () => {
    const session = { isArchived: true };

    it('locks a proposition that was never restituée', () => {
      expect(propositionLock({ isRestitue: false }, session)).toBe('ARCHIVED_SESSION');
    });

    it('blames the archive first', () => {
      expect(propositionLock({ isRestitue: true }, session)).toBe('ARCHIVED_SESSION');
    });
  });
});

describe('canScheduleAudition', () => {
  describe('given a non-archived session', () => {
    const session = { isArchived: false };

    it('allows an audition when no outcome is defined yet', () => {
      expect(canScheduleAudition({ outcome: null }, session)).toBe(true);
    });

    it.each(PropositionOutcome.nonFinalOutcomes())(
      'allows an audition while the outcome is still pending (%s)',
      (outcome) => {
        expect(canScheduleAudition({ outcome }, session)).toBe(true);
      },
    );

    it.each(PropositionOutcome.finalOutcomes())(
      'forbids an audition once the decision is final (%s)',
      (outcome) => {
        expect(canScheduleAudition({ outcome }, session)).toBe(false);
      },
    );
  });

  describe('given an archived session', () => {
    const session = { isArchived: true };
    it.each(PropositionOutcome.enum)(`prevents to schedule an audition with outcome: %s`, (outcome) => {
      expect(canScheduleAudition({ outcome }, session)).toBe(false);
    });
  });
});

describe('membreMemoVisibility', () => {
  const membre = { id: 'membre-1', impersonation: undefined, role: 'MEMBRE_DU_SIEGE' } as const;

  it('lets a membre keep notes on a proposition reported by others', () => {
    expect(membreMemoVisibility({ rapporteurIds: ['membre-2'] }, membre)).toBe('VISIBLE');
  });

  it('keeps the notes of a membre private from the admin impersonating them', () => {
    const impersonated = { ...membre, impersonation: { impersonatorId: 'admin-1' } };

    expect(membreMemoVisibility({ rapporteurIds: ['membre-2'] }, impersonated)).toBe('PRIVATE');
  });

  it('keeps a rapporteur from taking notes on a proposition in their charge', () => {
    expect(membreMemoVisibility({ rapporteurIds: ['membre-2', membre.id] }, membre)).toBeNull();
  });

  it.each(['SECRETARIAT_GENERAL'] as const)('keeps the secretariat (%s) from taking notes', (role) => {
    expect(
      membreMemoVisibility({ rapporteurIds: [] }, { id: 'sg-1', impersonation: undefined, role }),
    ).toBeNull();
  });
});

describe('canUpdateProposition', () => {
  const secretariat = { role: 'SECRETARIAT_GENERAL' } as const;

  it('lets the secretariat update an open proposition', () => {
    expect(canUpdateProposition({ lockedReason: null }, secretariat)).toBe(true);
  });

  it.each(['ARCHIVED_SESSION', 'RESTITUE'] as const)('freezes a locked proposition (%s)', (lockedReason) => {
    expect(canUpdateProposition({ lockedReason }, secretariat)).toBe(false);
  });

  it.each(['MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE'] as const)(
    'never lets a membre (%s) update it',
    (role) => {
      expect(canUpdateProposition({ lockedReason: null }, { role })).toBe(false);
    },
  );
});

describe('juridictionSheetRequired', () => {
  const secretariat = { role: 'SECRETARIAT_GENERAL' } as const;
  const awaited = {
    alertHidden: false,
    hasJuridictionSheet: false,
    lockedReason: null,
    targetedPoste: 'Procureur de la République TJ GRASSE',
  };

  it('asks the secretariat for the sheet of a poste that requires one', () => {
    expect(juridictionSheetRequired(awaited, secretariat)).toBe(true);
  });

  it('stops asking once the sheet is attached or the alert hidden', () => {
    expect(juridictionSheetRequired({ ...awaited, hasJuridictionSheet: true }, secretariat)).toBe(false);
    expect(juridictionSheetRequired({ ...awaited, alertHidden: true }, secretariat)).toBe(false);
  });

  it('asks nothing of a poste without a sheet', () => {
    expect(
      juridictionSheetRequired({ ...awaited, targetedPoste: 'Premier vice-procureur TJ LYON' }, secretariat),
    ).toBe(false);
  });

  it('asks nothing of whoever cannot update the proposition', () => {
    expect(juridictionSheetRequired({ ...awaited, lockedReason: 'RESTITUE' }, secretariat)).toBe(false);
    expect(juridictionSheetRequired(awaited, { role: 'MEMBRE_COMMUN' })).toBe(false);
  });
});

describe('sgCommentChangeSeenBy', () => {
  const change = { at: '2026-11-18T09:42:00.000Z', by: { id: 'sg-1', name: 'Anne\u00A0ROY' } };

  it('names the author to the secretariat', () => {
    expect(sgCommentChangeSeenBy(change, { role: 'SECRETARIAT_GENERAL' })).toEqual(change);
  });

  it.each(['MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE'] as const)(
    'gives the date without the author to a %s',
    (role) => {
      expect(sgCommentChangeSeenBy(change, { role })).toEqual({ at: change.at, by: null });
    },
  );
});
