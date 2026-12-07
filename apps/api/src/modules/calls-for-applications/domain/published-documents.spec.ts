import { publishedDocumentsOf } from './published-documents';

describe('publishedDocumentsOf', () => {
  const validatedPdf = {
    createdAt: new Date('2026-12-01T09:00:00Z'),
    id: 'pdf-1',
    name: 'Appel à candidatures - 01-12-2026.pdf',
  };

  it('should publish the pdf the Secrétariat général validated as the template', () => {
    expect(publishedDocumentsOf({ document: { pdf: validatedPdf } })).toEqual([
      { ...validatedPdf, type: { id: 'TEMPLATE', label: 'Trame' } },
    ]);
  });

  it.each([
    ['without document', null],
    ['whose document is a draft', { pdf: null }],
  ])('should publish nothing of a call %s', (_, document) => {
    expect(publishedDocumentsOf({ document })).toEqual([]);
  });
});
