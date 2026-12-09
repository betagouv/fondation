import { BadRequestException, type ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';

import { FILE_MIME_TYPES } from '../mime-type';
import { Sanitizer, UnprintablePdf } from '../sanitizers';
import { Objects } from '../storable/objects.storable';

import { MultipartFile } from './multipart.file';
import { StoreFileInterceptor } from './store-file.interceptor';

describe('StoreFileInterceptor', () => {
  it('refuses with a 400 that names the file a PDF Ghostscript cannot print', async () => {
    const put = vi.fn();
    const sanitizer = {
      sanitize: () => Promise.reject(new UnprintablePdf('ghostscript exited with 1')),
    } as unknown as Sanitizer;
    const interceptor = new StoreFileInterceptor({ put } as unknown as Objects, sanitizer);
    const file = new MultipartFile({
      buffers: [Buffer.from('%PDF-1.7 damaged')],
      filename: 'Avis.pdf',
      options: {
        deleteOnFail: true,
        id: 'file-id',
        overrideFiles: false,
        path: 'avis.pdf',
        type: FILE_MIME_TYPES.pdf,
      },
    });
    const context = {
      getType: () => 'http',
      switchToHttp: () => ({ getRequest: () => ({ body: { file } }) }),
    } as unknown as ExecutionContext;

    const refusal = interceptor.intercept(context, { handle: () => of(null) });

    await expect(refusal).rejects.toBeInstanceOf(BadRequestException);
    await expect(refusal).rejects.toMatchObject({
      response: {
        validationError:
          "« Avis.pdf » n'est pas un PDF lisible : enregistrez-le de nouveau en PDF, puis ajoutez-le",
      },
    });
    expect(put).not.toHaveBeenCalled();
  });
});
