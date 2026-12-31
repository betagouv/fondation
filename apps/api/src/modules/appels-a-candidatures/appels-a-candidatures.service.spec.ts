// oxlint-disable typescript/unbound-method
import { Readable } from 'node:stream';
import { text } from 'node:stream/consumers';

import { mock, type MockProxy } from 'vitest-mock-extended';

import { Clock } from '../framework/clock';
import { Files, Objects } from '../framework/files';

import { AppelsACandidaturesService } from './appels-a-candidatures.service';
import { CANDIDATURE_ATTACHMENT_MAX_BYTES, FileTooLarge } from './domain/candidature-attachment';
import { CandidatureAttachmentRepository } from './infrastructure/candidature-attachment.repository';

// the transaction of the insertion needs a database, which the mocked repository does without
vi.mock('@nestjs-cls/transactional', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Transactional: () => () => undefined,
}));

describe('AppelsACandidaturesService', () => {
  describe('receiving an attachment', () => {
    let attachments: MockProxy<CandidatureAttachmentRepository>;
    let files: MockProxy<Files>;
    let objects: MockProxy<Objects>;
    let service: AppelsACandidaturesService;
    let stored: { content: string; id: string; path: readonly string[] }[];

    const sending = (sent: { contentLength?: number } = {}) => ({
      content: Readable.from([Buffer.from('%PDF-1.7\n')]),
      contentLength: 9,
      contentType: 'application/pdf',
      id: 'attachment-1',
      ...sent,
    });

    beforeEach(() => {
      attachments = mock();
      attachments.isReceived.mockResolvedValue(false);
      attachments.add.mockResolvedValue(true);
      stored = [];
      objects = mock();
      objects.put.mockImplementation(async (puts) => {
        for (const { content, id, path } of puts) {
          stored.push({ content: await text(content as Readable), id, path: [path].flat() });
        }
        return [];
      });
      files = mock();
      files.deleteNow.mockResolvedValue();
      const clock = mock<Clock>();
      clock.now.mockReturnValue(new Date('2026-12-04T10:00:00Z'));
      service = new AppelsACandidaturesService(
        mock(),
        mock(),
        attachments,
        mock(),
        mock(),
        mock(),
        clock,
        mock(),
        mock(),
        files,
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        mock(),
        objects,
        mock(),
        mock(),
        mock(),
      );
    });

    it('should store an attachment Fondation has not received', async () => {
      const outcome = await service.receiveAttachment(sending());

      expect({ contents: stored.map(({ content }) => content), outcome }).toEqual({
        contents: ['%PDF-1.7\n'],
        outcome: 'STORED',
      });
    });

    it('should hold a single part of the attachment in memory at a time', async () => {
      await service.receiveAttachment(sending());

      expect(objects.put).toHaveBeenCalledWith(expect.anything(), { queueSize: 1 });
    });

    it('should ignore an attachment already received, without storing it again', async () => {
      attachments.isReceived.mockResolvedValue(true);

      expect({ outcome: await service.receiveAttachment(sending()), stored }).toEqual({
        outcome: 'IGNORED',
        stored: [],
      });
    });

    it('should refuse an attachment whose Content-Length is over the limit, before reading it', async () => {
      const sent = sending({ contentLength: CANDIDATURE_ATTACHMENT_MAX_BYTES + 1 });

      await expect(service.receiveAttachment(sent)).rejects.toThrow(FileTooLarge);
      expect({ read: sent.content.readableDidRead, stored }).toEqual({ read: false, stored: [] });
    });

    it('should delete its own copy when another sending of the same attachment was recorded first', async () => {
      attachments.add.mockResolvedValue(false);

      const outcome = await service.receiveAttachment(sending());

      const [{ id, path }] = stored as [(typeof stored)[number]];
      expect({ deleted: files.deleteNow.mock.calls, outcome }).toEqual({
        deleted: [[[{ id, path }]]],
        outcome: 'IGNORED',
      });
    });

    it('should delete its copy when it cannot record it, and fail', async () => {
      const failure = new Error('database down');
      attachments.add.mockRejectedValue(failure);

      await expect(service.receiveAttachment(sending())).rejects.toBe(failure);
      const [{ id, path }] = stored as [(typeof stored)[number]];
      expect(files.deleteNow.mock.calls).toEqual([[[{ id, path }]]]);
    });
  });
});
