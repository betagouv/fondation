// oxlint-disable typescript/unbound-method
import { Readable } from 'node:stream';

import { NoSuchKey, S3ServiceException } from '@aws-sdk/client-s3';
import { HttpService } from '@nestjs/axios';
import { HttpException, NotFoundException } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { of, throwError } from 'rxjs';
import { mock, type MockProxy } from 'vitest-mock-extended';

import { FileDelegate, FilePublicUrlDelegate } from '../../../generated/prisma/models';
import { Clock } from '../clock';
import { ApiConfig } from '../config';
import { Db } from '../database';
import { WideEvent } from '../wide-event';

import { Files } from './files';
import { FileMissingFromStorage } from './missing-from-storage';

vi.mock('@sentry/node', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sentry/node')>()),
  captureMessage: vi.fn(),
}));

describe('Files', () => {
  let tx: { file: MockProxy<FileDelegate>; filePublicUrl: MockProxy<FilePublicUrlDelegate> };
  let http: MockProxy<HttpService>;
  let send: ReturnType<typeof vi.fn>;
  let files: Files;
  let storageFailures: number;

  const linkedCopy = { id: 'copy-id', path: ['observations', 'courrier.pdf'] };

  beforeEach(() => {
    vi.mocked(Sentry.captureMessage).mockClear();

    tx = { file: mock(), filePublicUrl: mock() };
    // comparing the delegate to a deep partial of the Prisma client exhausts the compiler
    const db = mock<Db>({ tx: tx as never });
    db.isTransactionActive.mockReturnValue(false);
    db.withTransaction.mockImplementation(((...args: unknown[]) => {
      const fn = args.find((a) => typeof a === 'function') as () => unknown;
      return fn();
    }) as never);

    http = mock<HttpService>();
    const wideEvent = mock<WideEvent>();
    storageFailures = 0;
    wideEvent.timeCall.mockImplementation(async (_, call, isFailure) => {
      try {
        return await call();
      } catch (error) {
        if (isFailure?.(error) ?? true) storageFailures++;
        throw error;
      }
    });
    files = new Files(
      new Clock(),
      db,
      http,
      {
        originUrl: 'http://localhost:3000',
        s3: { bucket: 'fondation', region: 'fr-par', signedUrlDurationSeconds: 60 },
      } as ApiConfig,
      wideEvent,
    );

    send = vi.fn().mockResolvedValue({ Deleted: [], Errors: [] });
    (files as any).client = { send };
  });

  describe('deleteNow', () => {
    it('keeps the object in storage while another file row points to it', async () => {
      tx.file.findMany.mockResolvedValue([{ path: linkedCopy.path }] as never);

      await files.deleteNow([linkedCopy]);

      expect(send).not.toHaveBeenCalled();
      expect(tx.file.delete).toHaveBeenCalledWith({ where: { id: linkedCopy.id } });
    });

    it('removes the object from storage once no other file row points to it', async () => {
      tx.file.findMany.mockResolvedValue([]);

      await files.deleteNow([linkedCopy]);

      expect(send).toHaveBeenCalledOnce();
      expect(send.mock.calls[0]![0].input.Delete.Objects).toEqual([{ Key: 'observations/courrier.pdf' }]);
      expect(tx.file.delete).toHaveBeenCalledWith({ where: { id: linkedCopy.id } });
    });

    it('lets the caller know the storage failed to delete, keeping the row', async () => {
      tx.file.findMany.mockResolvedValue([]);
      send.mockResolvedValue({ Deleted: [], Errors: [{ Key: 'observations/courrier.pdf' }] });

      await expect(files.deleteNow([linkedCopy])).rejects.toThrow('failed deleting 1 files');
      expect(tx.file.delete).not.toHaveBeenCalled();
    });
  });

  describe('getFileContent', () => {
    const storedFile = { id: 'file-id', name: 'courrier.pdf', path: ['observations', 'courrier.pdf'] };

    function storageAnswers(status: number, data: unknown = null) {
      const error = new AxiosError('storage error', undefined, undefined, undefined, {
        config: { headers: new AxiosHeaders() },
        data,
        headers: {},
        status,
        statusText: '',
      });
      http.get.mockReturnValue(throwError(() => error));
    }

    beforeEach(() => {
      tx.filePublicUrl.findUnique.mockResolvedValue({
        expiresAt: new Date(Date.now() + 60_000),
        file: storedFile,
        url: 'https://s3.example/observations/courrier.pdf',
      } as never);
    });

    it('answers not found and warns Sentry when the storage lost a file the database knows', async () => {
      storageAnswers(404);

      await expect(files.getFileContent('public-url-id')).rejects.toThrow(FileMissingFromStorage);
      expect(Sentry.captureMessage).toHaveBeenCalledWith(expect.any(String), {
        extra: { fileId: 'file-id', path: 'observations/courrier.pdf' },
        level: 'warning',
      });
      expect(storageFailures).toBe(0);
    });

    it('lets go the body of a refused read, which would hold its socket', async () => {
      const body = Readable.from(['<Error><Code>NoSuchKey</Code></Error>']);
      storageAnswers(404, body);

      await expect(files.getFileContent('public-url-id')).rejects.toThrow(FileMissingFromStorage);
      expect(body.destroyed).toBe(true);
    });

    it('keeps a storage refusal as a server error', async () => {
      storageAnswers(403);

      await expect(files.getFileContent('public-url-id')).rejects.toBeInstanceOf(AxiosError);
      expect(Sentry.captureMessage).not.toHaveBeenCalled();
      expect(storageFailures).toBe(1);
    });

    function storageStreams(response: Pick<AxiosResponse, 'headers' | 'status'>) {
      http.get.mockReturnValue(of({ ...response, data: Readable.from(['abcd']) } as AxiosResponse));
    }

    it('asks the storage for the range of bytes the reader wants and tells the one it answers', async () => {
      storageStreams({ headers: { 'content-length': '4', 'content-range': 'bytes 0-3/10' }, status: 206 });

      const answer = await files.getFileContent('public-url-id', { range: 'bytes=0-3' });

      expect(http.get).toHaveBeenCalledWith(
        'https://s3.example/observations/courrier.pdf',
        expect.objectContaining({ headers: expect.objectContaining({ Range: 'bytes=0-3' }) }),
      );
      expect(answer.contentRange).toBe('bytes 0-3/10');
      expect(answer.file.getHeaders().length).toBe(4);
    });

    it('answers the whole file, and no range, to a reader who asks none', async () => {
      storageStreams({ headers: { 'content-length': '4' }, status: 200 });

      const answer = await files.getFileContent('public-url-id');

      expect(answer.contentRange).toBeNull();
      expect(http.get.mock.calls[0]?.[1]?.headers).not.toHaveProperty('Range');
    });

    it('refuses a range past the end of the file as such', async () => {
      storageAnswers(416);

      await expect(files.getFileContent('public-url-id', { range: 'bytes=99-' })).rejects.toSatisfy(
        (error) => error instanceof HttpException && error.getStatus() === 416,
      );
      expect(storageFailures).toBe(0);
    });

    it('keeps an unknown or expired public url apart from a file the storage lost', async () => {
      tx.filePublicUrl.findUnique.mockResolvedValue(null);

      const content = files.getFileContent('public-url-id');

      await expect(content).rejects.toThrow(NotFoundException);
      await expect(content).rejects.not.toBeInstanceOf(FileMissingFromStorage);
    });
  });

  describe('getFile', () => {
    beforeEach(() => {
      tx.file.findUnique.mockResolvedValue({ path: ['ordres-du-jour', 'ordre-du-jour.pdf'] } as never);
    });

    it('answers no file and warns Sentry when the storage lost a file the database knows', async () => {
      send.mockRejectedValue(new NoSuchKey({ $metadata: {}, message: 'The specified key does not exist.' }));

      await expect(files.getFile({ fileId: 'file-id' })).resolves.toBeNull();
      expect(Sentry.captureMessage).toHaveBeenCalledWith(expect.any(String), {
        extra: { fileId: 'file-id', path: 'ordres-du-jour/ordre-du-jour.pdf' },
        level: 'warning',
      });
    });

    it('lets any other storage failure through', async () => {
      const failure = new S3ServiceException({
        $fault: 'client',
        $metadata: {},
        message: 'Access Denied',
        name: 'AccessDenied',
      });
      send.mockRejectedValue(failure);

      await expect(files.getFile({ fileId: 'file-id' })).rejects.toBe(failure);
      expect(Sentry.captureMessage).not.toHaveBeenCalled();
    });
  });
});
