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
      rapporteurId,
      fileUsage: 'ATTACHMENT',
      files: [{ id: 'file-id' }],
    });

    const [filesAttached] = rapport.messages;

    expect(filesAttached).toBeInstanceOf(RapportFilesAttached);
    expect(filesAttached).toMatchObject({
      id: rapportId,
      rapporteurId,
      usage: 'ATTACHMENT',
      files: [{ id: 'file-id' }],
    });
  });

  it('should ignore an empty list of files to attach', () => {
    const rapport = Rapport.from({
      id: randomUUID(),
    });

    rapport.attachFiles({
      rapporteurId: randomUUID(),
      fileUsage: 'ATTACHMENT',
      files: [],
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
