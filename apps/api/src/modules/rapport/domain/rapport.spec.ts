import { randomUUID } from 'node:crypto';

import { Rapport, RapportAttachmentDetached, RapportFilesAttached } from './rapport';

describe('Rapport', () => {
  it('should attach a file to a rapport', () => {
    const rapportId = randomUUID();
    const rapport = Rapport.from({
      id: rapportId,
    });

    const rapporteurId = randomUUID();
    rapport.attachFiles({
      files: [{ id: 'file-id' }],
      fileUsage: 'ATTACHMENT',
      rapporteurId,
    });

    const [filesAttached] = rapport.messages;

    expect(filesAttached).toBeInstanceOf(RapportFilesAttached);
    expect(filesAttached).toMatchObject({
      files: [{ id: 'file-id' }],
      id: rapportId,
      rapporteurId,
      usage: 'ATTACHMENT',
    });
  });

  it('should ignore an empty list of files to attach', () => {
    const rapport = Rapport.from({
      id: randomUUID(),
    });

    rapport.attachFiles({
      files: [],
      fileUsage: 'ATTACHMENT',
      rapporteurId: randomUUID(),
    });
    expect(rapport.messages).toHaveLength(0);
  });

  it('should detach an attachment from rapport by its id', () => {
    const rapportId = randomUUID();
    const fileId = randomUUID();
    const rapport = Rapport.from({ id: rapportId });

    rapport.detachAttachment({ fileId });

    expect(rapport.messages).toEqual([new RapportAttachmentDetached(rapportId, fileId)]);
  });
});
