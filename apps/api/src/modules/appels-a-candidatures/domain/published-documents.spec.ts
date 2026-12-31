import { publishedDocumentsOf } from './published-documents';

describe('publishedDocumentsOf', () => {
  const file = (id: string, name: string, createdAt = '2026-12-02T09:00:00Z') => ({
    createdAt: new Date(createdAt),
    id,
    name,
  });
  const signed = file('signed-1', 'Appel signé.pdf');

  it('should publish the version the president signed as the appel', () => {
    expect(publishedDocumentsOf({ attachments: [{ file: signed, type: 'SIGNED_DOCUMENT' }] })).toEqual([
      { ...signed, type: { id: 'APPEL', label: 'Appel à candidatures' } },
    ]);
  });

  it('should publish nothing of an appel without attachment', () => {
    expect(publishedDocumentsOf({ attachments: [] })).toEqual([]);
  });

  it('should publish the annexes after the signed version, whatever their order, and not the other attachments', () => {
    const annex = file('annex-1', 'Fiche de poste.pdf', '2026-11-30T09:00:00Z');

    const documents = publishedDocumentsOf({
      attachments: [
        { file: file('other-1', 'Note interne.pdf'), type: 'OTHER' },
        { file: annex, type: 'TEMPLATE_ANNEX' },
        { file: signed, type: 'SIGNED_DOCUMENT' },
      ],
    });

    expect(documents).toEqual([
      { ...signed, type: { id: 'APPEL', label: 'Appel à candidatures' } },
      { ...annex, type: { id: 'ANNEX', label: 'Annexe' } },
    ]);
  });

  it('should keep the annexes in the order they come, the one Fondation lists them in', () => {
    const annexes = publishedDocumentsOf({
      attachments: [
        file('annex-a', 'Annexe 1.pdf', '2026-12-03T09:00:00Z'),
        file('annex-d', 'fiche de poste.pdf'),
        file('annex-c', 'Calendrier.pdf'),
      ].map((annex) => ({ file: annex, type: 'TEMPLATE_ANNEX' as const })),
    });

    expect(annexes.map(({ id }) => id)).toEqual(['annex-a', 'annex-d', 'annex-c']);
  });
});
