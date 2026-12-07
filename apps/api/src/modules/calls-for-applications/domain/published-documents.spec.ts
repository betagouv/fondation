import { publishedDocumentsOf } from './published-documents';

describe('publishedDocumentsOf', () => {
  const validatedPdf = {
    createdAt: new Date('2026-12-01T09:00:00Z'),
    id: 'pdf-1',
    name: 'Appel à candidatures - 01-12-2026.pdf',
  };
  const file = (id: string, name: string, createdAt = '2026-12-02T09:00:00Z') => ({
    createdAt: new Date(createdAt),
    id,
    name,
  });

  it('should publish the pdf the Secrétariat général validated as the template', () => {
    expect(publishedDocumentsOf({ attachments: [], document: { pdf: validatedPdf } })).toEqual([
      { ...validatedPdf, type: { id: 'TEMPLATE', label: 'Trame' } },
    ]);
  });

  it.each([
    ['without document', null],
    ['whose document is a draft', { pdf: null }],
  ])('should publish nothing of a call %s', (_, document) => {
    expect(publishedDocumentsOf({ attachments: [], document })).toEqual([]);
  });

  it('should publish the annexes of the template after it, and neither the other attachments nor the signed document', () => {
    const annex = file('annex-1', 'Fiche de poste.pdf', '2026-11-30T09:00:00Z');

    const documents = publishedDocumentsOf({
      attachments: [
        { file: file('other-1', 'Note interne.pdf'), type: 'OTHER' },
        { file: annex, type: 'TEMPLATE_ANNEX' },
        { file: file('signed-1', 'Appel signé.pdf'), type: 'SIGNED_DOCUMENT' },
      ],
      document: { pdf: validatedPdf },
    });

    expect(documents).toEqual([
      { ...validatedPdf, type: { id: 'TEMPLATE', label: 'Trame' } },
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
      document: null,
    });

    expect(annexes.map(({ id }) => id)).toEqual(['annex-a', 'annex-d', 'annex-c']);
  });
});
