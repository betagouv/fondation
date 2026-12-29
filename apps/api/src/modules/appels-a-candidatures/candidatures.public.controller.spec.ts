// oxlint-disable typescript/unbound-method
import { InternalServerErrorException } from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import { mock, type MockProxy } from 'vitest-mock-extended';

import { WideEvent } from '../framework/wide-event';

import { AppelsACandidaturesService } from './appels-a-candidatures.service';
import { CandidaturesPublicController } from './candidatures.public.controller';
import { FileTooLarge } from './domain/candidature-attachment';

describe('CandidaturesPublicController', () => {
  const attachmentId = '0b3c5a3e-4f0e-4c4b-9d6e-2a1f7c8d9e10';

  let appelsACandidatures: MockProxy<AppelsACandidaturesService>;
  let controller: CandidaturesPublicController;

  // the request of a body cut short: its connection is still open for the answer, or gone with the client
  function cutShort(connection: { destroyed: boolean }) {
    const res = { destroyed: connection.destroyed, setHeader: vi.fn() };
    return { request: { complete: false, res } as unknown as ExpressRequest, res };
  }

  beforeEach(() => {
    appelsACandidatures = mock();
    controller = new CandidaturesPublicController(appelsACandidatures, mock<WideEvent>());
  });

  describe('sending an attachment', () => {
    it('should close the connection of a refusal answered before the end of the body', async () => {
      const refusal = new FileTooLarge();
      appelsACandidatures.receiveAttachment.mockRejectedValue(refusal);
      const { request, res } = cutShort({ destroyed: false });

      await expect(
        controller.sendAttachment(attachmentId, undefined, 'application/pdf', request),
      ).rejects.toBe(refusal);
      expect(res.setHeader).toHaveBeenCalledWith('Connection', 'close');
    });

    it('should answer nothing, nor fail, to a site gone away in the middle of the file', async () => {
      appelsACandidatures.receiveAttachment.mockRejectedValue(new InternalServerErrorException());
      const { request } = cutShort({ destroyed: true });

      await expect(
        controller.sendAttachment(attachmentId, undefined, 'application/pdf', request),
      ).resolves.toBeUndefined();
    });
  });
});
