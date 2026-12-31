import {
  AttachedFilesToSynthese,
  OnlyAuthorCanWriteSynthese,
  RenamedSyntheseFile,
  Synthese,
  SyntheseAttachmentsLocked,
  SyntheseCreated,
  SyntheseSessionIsArchived,
  UnknownReader,
  UpdatedSyntheseReaderList,
} from './synthese';

describe('Synthese', () => {
  it('should create the synthèse of a proposition of an open session', () => {
    const synthese = Synthese.create({
      propositionId: 'proposition-1',
      sessionId: 'session-1',
      sessionIsArchived: false,
    });

    expect(synthese.messages).toEqual([new SyntheseCreated('session-1', synthese.id)]);
  });

  it('should refuse to create the synthèse of a proposition of an archived session', () => {
    expect(() =>
      Synthese.create({ propositionId: 'proposition-1', sessionId: 'session-1', sessionIsArchived: true }),
    ).toThrow(SyntheseSessionIsArchived);
  });

  it('should refuse to load the synthèse of a proposition of an archived session', () => {
    expect(() =>
      Synthese.from({
        authorId: null,
        id: 'proposition-1',
        readerIds: [],
        sessionId: 'session-1',
        sessionIsArchived: true,
      }),
    ).toThrow(SyntheseSessionIsArchived);
  });

  describe('readers', () => {
    const synthese = () =>
      Synthese.from({
        authorId: null,
        id: 'proposition-1',
        readerIds: ['deactivated-reader'],
        sessionId: 'session-1',
        sessionIsArchived: false,
      });

    it('should keep a reader deactivated since', () => {
      const read = synthese();

      read.updateReadersList({
        availableUserIds: new Set(['reader-1']),
        readerIds: ['deactivated-reader', 'reader-1'],
      });

      expect(read.messages).toEqual([
        new UpdatedSyntheseReaderList(read.id, ['deactivated-reader', 'reader-1']),
      ]);
    });

    it('should refuse a new reader who is not available, deactivated for instance', () => {
      expect(() =>
        synthese().updateReadersList({ availableUserIds: new Set(), readerIds: ['another-deactivated'] }),
      ).toThrow(UnknownReader);
    });
  });

  describe('attachments', () => {
    const writtenBy = (authorId: string | null) =>
      Synthese.from({
        authorId,
        id: 'proposition-1',
        readerIds: [],
        sessionId: 'session-1',
        sessionIsArchived: false,
      });

    it('should let its author rename an attachment', () => {
      const synthese = writtenBy('author');

      synthese.renameFile({
        fileId: 'f-1',
        isPropositionLocked: false,
        name: 'Avis',
        user: { id: 'author', role: 'SECRETARIAT_GENERAL' },
      });

      expect(synthese.messages).toEqual([new RenamedSyntheseFile(synthese.id, 'f-1', 'Avis')]);
    });

    it('should keep the attachments to its author once someone wrote it', () => {
      const synthese = writtenBy('author');
      const user = { id: 'colleague', role: 'SECRETARIAT_GENERAL' } as const;
      const isPropositionLocked = false;

      expect(() => synthese.attachFiles({ fileIds: ['f-2'], user })).toThrow(OnlyAuthorCanWriteSynthese);
      expect(() => synthese.detachFiles({ fileIds: ['f-1'], isPropositionLocked, user })).toThrow(
        OnlyAuthorCanWriteSynthese,
      );
      expect(() => synthese.renameFile({ fileId: 'f-1', isPropositionLocked, name: 'Avis', user })).toThrow(
        OnlyAuthorCanWriteSynthese,
      );
      expect(() => synthese.includeFilesIntoContent({ fileIds: ['f-3'], user })).toThrow(
        OnlyAuthorCanWriteSynthese,
      );
    });

    it('should keep the attachments of a proposition figée as they are, while still adding some', () => {
      const synthese = writtenBy('author');
      const user = { id: 'author', role: 'SECRETARIAT_GENERAL' } as const;
      const isPropositionLocked = true;

      expect(() => synthese.detachFiles({ fileIds: ['f-1'], isPropositionLocked, user })).toThrow(
        SyntheseAttachmentsLocked,
      );
      expect(() => synthese.renameFile({ fileId: 'f-1', isPropositionLocked, name: 'Avis', user })).toThrow(
        SyntheseAttachmentsLocked,
      );
      synthese.attachFiles({ fileIds: ['f-2'], user });

      expect(synthese.messages).toEqual([new AttachedFilesToSynthese(synthese.id, ['f-2'])]);
    });
  });

  describe('reading order', () => {
    const readers = [
      { firstName: 'Anne', fonctionAuCsm: null, lastName: 'Abel' },
      { firstName: 'Xavier', fonctionAuCsm: 'SECRETAIRE_GENERAL', lastName: 'Serrier' },
      { firstName: 'Rémy', fonctionAuCsm: 'PRESIDENT_PARQUET', lastName: 'Heitz' },
      { firstName: 'Christophe', fonctionAuCsm: 'PRESIDENT_SIEGE', lastName: 'Soulard' },
      { firstName: 'Éric', fonctionAuCsm: null, lastName: 'Émile' },
      { firstName: 'Pascal', fonctionAuCsm: 'PRESIDENT_SUPPLEANT_SIEGE', lastName: 'Chauvin' },
    ] as const;

    it('should put the president of the formation first, then the secrétaire général, then the others by name', () => {
      expect(Synthese.inReadingOrder(readers, 'SIEGE').map(({ lastName }) => lastName)).toEqual([
        'Soulard',
        'Serrier',
        'Abel',
        'Chauvin',
        'Émile',
        'Heitz',
      ]);
    });

    it('should put the president of the parquet first on a synthèse of the parquet', () => {
      expect(Synthese.inReadingOrder(readers, 'PARQUET')[0]?.lastName).toBe('Heitz');
    });
  });
});
