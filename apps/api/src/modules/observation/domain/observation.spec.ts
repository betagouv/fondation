import {
  ObservationAlreadyExist,
  ObservationAttachmentLinked,
  ObservationAttachmentsAdded,
  ObservationAttachmentsLocked,
  ObservationBlockEmptied,
  ObservationBlockReopened,
  Observation,
  ObservationCreated,
  ObservationDeleted,
  ObservationFollowedUp,
  ObservationMembreCommentWritten,
  ObservationUpdated,
  UserNotAllowedToAttachScreenshotsError,
  UserNotAllowedToWriteCommentError,
} from './observation';
import { ObservationFollowUp } from './observation-follow-up';

describe('Observation', () => {
  it('should follow-up on an observation', () => {
    const observation = Observation.from({
      id: 'obs-1',
      dateReception: new Date(),
      magistratId: 'magistrat-1',
      propositionId: 'proposition-1',
      sessionId: 'session-1',
    });

    observation.followUpWith({
      comment: 'this is a comment',
      followUp: 'INTERESTING',
      userId: 'user-id',
    });

    const [message] = observation.messages;
    expect(message).toEqual(
      new ObservationFollowedUp(
        'obs-1',
        ObservationFollowUp.from({
          followUp: 'INTERESTING',
          comment: 'this is a comment',
        }),
        'user-id',
      ),
    );
  });

  it('should remove observation follow-up', () => {
    const observation = Observation.from({
      id: 'obs-1',
      dateReception: new Date(),
      magistratId: 'magistrat-1',
      propositionId: 'proposition-1',
      sessionId: 'session-1',
    });

    observation.followUpWith({
      comment: null,
      followUp: null,
      userId: 'user-id',
    });

    const [message] = observation.messages;
    expect(message).toEqual(new ObservationFollowedUp('obs-1', null, null));
  });

  describe('the audition of the observant', () => {
    const AUTHOR = { impersonatorId: null, userId: 'user-1' };
    const observation = () =>
      Observation.from({
        dateReception: new Date(2026, 4, 2),
        id: 'obs-1',
        magistratId: 'magistrat-1',
        propositionId: 'proposition-1',
        sessionId: 'session-1',
      });

    it('drops the audition with the last observation of the observant', () => {
      const deleted = observation();

      deleted.delete({ ...AUTHOR, isLastOfObservant: true });

      expect(deleted.messages).toEqual([
        new ObservationDeleted('obs-1'),
        new ObservationBlockEmptied('session-1', 'magistrat-1', 'user-1', null),
      ]);
    });

    it('keeps the audition while the observant has other observations', () => {
      const deleted = observation();

      deleted.delete({ ...AUTHOR, isLastOfObservant: false });

      expect(deleted.messages).toEqual([new ObservationDeleted('obs-1')]);
    });

    it('drops the audition of the replaced observant when it was their last observation', () => {
      const updated = observation();

      updated.update({
        ...AUTHOR,
        dateReception: new Date(2026, 4, 2),
        description: '',
        isLastOfObservant: true,
        magistratId: 'magistrat-2',
      });

      expect(updated.messages).toContainEqual(
        new ObservationBlockEmptied('session-1', 'magistrat-1', 'user-1', null),
      );
    });

    it('keeps the audition when the observant stays the same', () => {
      const updated = observation();

      updated.update({
        ...AUTHOR,
        dateReception: new Date(2026, 4, 2),
        description: '',
        isLastOfObservant: true,
        magistratId: 'magistrat-1',
      });

      expect(updated.messages).toEqual([expect.any(ObservationUpdated)]);
    });
  });

  describe('the creation', () => {
    const CREATION = {
      createdByUserId: 'user-1',
      dateReception: new Date(2026, 4, 2),
      description: ' Courrier du chef de cour ',
      files: [],
      linkedAttachments: [],
      magistratId: 'magistrat-1',
      sessionId: 'session-1',
    };

    it('refuses an observant who already observed the proposition', () => {
      expect(() =>
        Observation.create({
          ...CREATION,
          proposition: { id: 'proposition-1', observations: [{ magistratId: 'magistrat-1' }] },
        }),
      ).toThrow(new ObservationAlreadyExist(['proposition-1'], 'magistrat-1'));
    });

    it('creates one observation on each proposition', () => {
      const created = Observation.createOnEach({
        ...CREATION,
        propositions: [
          { id: 'proposition-1', observations: [] },
          { id: 'proposition-2', observations: [{ magistratId: 'magistrat-2' }] },
        ],
      });

      expect(created.flatMap(({ messages }) => messages)).toEqual([
        new ObservationCreated(
          created[0]!.id,
          'proposition-1',
          'session-1',
          'magistrat-1',
          new Date(2026, 4, 2),
          'user-1',
          'Courrier du chef de cour',
        ),
        new ObservationBlockReopened('session-1', 'magistrat-1'),
        new ObservationCreated(
          created[1]!.id,
          'proposition-2',
          'session-1',
          'magistrat-1',
          new Date(2026, 4, 2),
          'user-1',
          'Courrier du chef de cour',
        ),
        new ObservationBlockReopened('session-1', 'magistrat-1'),
      ]);
      expect(created[0]!.id).not.toBe(created[1]!.id);
    });

    it('attaches the uploaded files to the first proposition and links copies of them on the others', () => {
      const letter = { fileId: 'file-letter', observationId: 'obs-earlier' };

      const [first, second, third] = Observation.createOnEach({
        ...CREATION,
        files: [{ id: 'file-scan' }],
        linkedAttachments: [letter],
        propositions: [
          { id: 'proposition-1', observations: [] },
          { id: 'proposition-2', observations: [] },
          { id: 'proposition-3', observations: [] },
        ],
      });

      const attachments = (observation: Observation) =>
        observation.messages.filter(
          (message) =>
            message instanceof ObservationAttachmentsAdded || message instanceof ObservationAttachmentLinked,
        );
      expect(attachments(first!)).toEqual([
        new ObservationAttachmentsAdded(first!.id, [{ id: 'file-scan' }]),
        new ObservationAttachmentLinked(first!.id, letter),
      ]);
      for (const other of [second!, third!]) {
        expect(attachments(other)).toEqual([
          new ObservationAttachmentLinked(other.id, letter),
          new ObservationAttachmentLinked(other.id, { fileId: 'file-scan', observationId: first!.id }),
        ]);
      }
    });

    it('creates none when the observant already observed one of the propositions', () => {
      expect(() =>
        Observation.createOnEach({
          ...CREATION,
          propositions: [
            { id: 'proposition-1', observations: [] },
            { id: 'proposition-2', observations: [{ magistratId: 'magistrat-1' }] },
          ],
        }),
      ).toThrow(new ObservationAlreadyExist(['proposition-2'], 'magistrat-1'));
    });
  });

  describe('the tracking of the bloc', () => {
    it('reopens the bloc a new observation joins', () => {
      const created = Observation.create({
        createdByUserId: 'user-1',
        dateReception: new Date(2026, 4, 2),
        description: null,
        files: [],
        linkedAttachments: [],
        magistratId: 'magistrat-1',
        proposition: { id: 'proposition-1', observations: [] },
        sessionId: 'session-1',
      });

      expect(created.messages).toContainEqual(new ObservationBlockReopened('session-1', 'magistrat-1'));
    });

    it('reopens the bloc of the observant an observation moves to', () => {
      const updated = Observation.from({
        dateReception: new Date(2026, 4, 2),
        id: 'obs-1',
        magistratId: 'magistrat-1',
        propositionId: 'proposition-1',
        sessionId: 'session-1',
      });

      updated.update({
        dateReception: new Date(2026, 4, 2),
        description: '',
        impersonatorId: null,
        isLastOfObservant: false,
        magistratId: 'magistrat-2',
        userId: 'user-1',
      });

      expect(updated.messages).toContainEqual(new ObservationBlockReopened('session-1', 'magistrat-2'));
    });
  });

  it('keeps the attachments of a proposition figée as they are', () => {
    const observation = Observation.from({
      dateReception: new Date(2026, 4, 2),
      id: 'obs-1',
      magistratId: 'magistrat-1',
      propositionId: 'proposition-1',
      sessionId: 'session-1',
    });
    const isPropositionLocked = true;

    expect(() => observation.removeAttachments({ fileIds: ['f-1'], isPropositionLocked })).toThrow(
      ObservationAttachmentsLocked,
    );
    expect(() => observation.renameAttachment({ fileId: 'f-1', isPropositionLocked, name: 'Avis' })).toThrow(
      ObservationAttachmentsLocked,
    );
    // an update that detaches nothing goes through
    observation.removeAttachments({ fileIds: [], isPropositionLocked });
    expect(observation.messages).toEqual([]);
  });

  describe('the comment of a membre', () => {
    const observation = () =>
      Observation.from({
        dateReception: new Date(2026, 4, 2),
        id: 'obs-1',
        magistratId: 'magistrat-1',
        propositionId: 'proposition-1',
        sessionId: 'session-1',
      });

    const impersonation = { impersonatorId: 'admin-1' };

    it('lets a rapporteur of the proposition comment', () => {
      const commented = observation();

      commented.writeMembreComment({
        comment: 'À vérifier',
        impersonation: undefined,
        rapporteurIds: ['user-1'],
        userId: 'user-1',
      });

      expect(commented.messages).toEqual([
        new ObservationMembreCommentWritten('obs-1', 'user-1', 'À vérifier'),
      ]);
    });

    it('refuses the comment of a membre who does not report on the proposition', () => {
      expect(() =>
        observation().writeMembreComment({
          comment: 'À vérifier',
          impersonation: undefined,
          rapporteurIds: ['user-2'],
          userId: 'user-1',
        }),
      ).toThrow(UserNotAllowedToWriteCommentError);
    });

    it('refuses the comment written by the admin impersonating a rapporteur', () => {
      expect(() =>
        observation().writeMembreComment({
          comment: 'À vérifier',
          impersonation,
          rapporteurIds: ['user-1'],
          userId: 'user-1',
        }),
      ).toThrow(UserNotAllowedToWriteCommentError);
    });

    it('refuses the screenshots of a membre who does not report on the proposition', () => {
      expect(() =>
        observation().attachMembreCommentScreenshots({
          files: [{ id: 'file-1' }],
          impersonation: undefined,
          rapporteurIds: ['user-2'],
          userId: 'user-1',
        }),
      ).toThrow(UserNotAllowedToAttachScreenshotsError);
    });

    it('shows a membre the comment they wrote', () => {
      const reader = { impersonation: undefined, rapporteurIds: ['user-1'], userId: 'user-1' };

      expect(Observation.membreCommentVisibility(reader, { exists: true })).toBe('VISIBLE');
    });

    it('keeps the comment of a former rapporteur readable to them', () => {
      const reader = { impersonation: undefined, rapporteurIds: ['user-2'], userId: 'user-1' };

      expect(Observation.membreCommentVisibility(reader, { exists: true })).toBe('VISIBLE');
    });

    it('keeps the comment of a rapporteur private from the admin impersonating them, written or not', () => {
      const reader = { impersonation, rapporteurIds: ['user-1'], userId: 'user-1' };

      expect(Observation.membreCommentVisibility(reader, { exists: false })).toBe('PRIVATE');
    });

    it('hides the comment of a former rapporteur from the admin impersonating them', () => {
      const reader = { impersonation, rapporteurIds: ['user-2'], userId: 'user-1' };

      expect(Observation.membreCommentVisibility(reader, { exists: true })).toBeNull();
    });

    it('refuses the screenshots attached by the admin impersonating a rapporteur', () => {
      expect(() =>
        observation().attachMembreCommentScreenshots({
          files: [{ id: 'file-1' }],
          impersonation,
          rapporteurIds: ['user-1'],
          userId: 'user-1',
        }),
      ).toThrow(UserNotAllowedToAttachScreenshotsError);
    });
  });

  it.each([
    { canEdit: true, isArchived: false, role: 'SECRETARIAT_GENERAL' },
    { canEdit: false, isArchived: true, role: 'SECRETARIAT_GENERAL' },
    { canEdit: false, isArchived: false, role: 'MEMBRE_COMMUN' },
  ] as const)(
    'lets only the secretariat edit, in a session not archived: $role, archived $isArchived',
    (row) => {
      expect(Observation.canEdit(row)).toBe(row.canEdit);
    },
  );
});
