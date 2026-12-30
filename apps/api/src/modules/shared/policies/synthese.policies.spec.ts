import { canReadSynthese, canWriteSynthese, syntheseVisibility } from './synthese.policies';

const secretariat = { id: 'sg-1', impersonation: undefined, role: 'SECRETARIAT_GENERAL' } as const;
const reader = { id: 'membre-1', impersonation: undefined, role: 'MEMBRE_DU_SIEGE' } as const;
const impersonatedReader = { ...reader, impersonation: { impersonatorId: 'admin-1' } };
const membre = { id: 'membre-2', impersonation: undefined, role: 'MEMBRE_DU_PARQUET' } as const;

describe('canReadSynthese', () => {
  describe('given a synthèse without author', () => {
    const synthese = { authorId: null, readerIds: [reader.id] };

    it('lets the secretariat read it', () => {
      expect(canReadSynthese(synthese, secretariat)).toBe(true);
    });

    it('lets its readers read it', () => {
      expect(canReadSynthese(synthese, reader)).toBe(true);
    });

    it('hides it from other membres', () => {
      expect(canReadSynthese(synthese, membre)).toBe(false);
    });
  });

  describe('given a synthèse with an author', () => {
    const synthese = { authorId: 'sg-2', readerIds: [reader.id] };

    it('lets its author read it', () => {
      expect(
        canReadSynthese(synthese, { id: 'sg-2', impersonation: undefined, role: 'SECRETARIAT_GENERAL' }),
      ).toBe(true);
    });

    it('lets its readers read it', () => {
      expect(canReadSynthese(synthese, reader)).toBe(true);
    });

    it('hides it from the admin impersonating one of its readers', () => {
      expect(canReadSynthese(synthese, impersonatedReader)).toBe(false);
    });

    it('hides it from the rest of the secretariat', () => {
      expect(canReadSynthese(synthese, secretariat)).toBe(false);
    });
  });
});

describe('syntheseVisibility', () => {
  const synthese = { readerIds: [reader.id] };

  it('shows a synthèse to the membres it is shared with', () => {
    expect(syntheseVisibility(synthese, reader)).toBe('VISIBLE');
  });

  it('keeps it private from the admin impersonating one of them', () => {
    expect(syntheseVisibility(synthese, impersonatedReader)).toBe('PRIVATE');
  });

  it('says nothing to a membre it is not shared with', () => {
    expect(syntheseVisibility(synthese, membre)).toBeNull();
  });
});

describe('canWriteSynthese', () => {
  it('lets the secretariat write a synthèse without author', () => {
    expect(canWriteSynthese({ authorId: null }, secretariat)).toBe(true);
  });

  it('keeps a synthèse without author away from membres', () => {
    expect(canWriteSynthese({ authorId: null }, reader)).toBe(false);
  });

  it('leaves a synthèse with an author to its author', () => {
    expect(canWriteSynthese({ authorId: 'sg-2' }, secretariat)).toBe(false);
  });
});
