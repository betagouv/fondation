import { ChangeAppelACandidaturesDocumentDestinatairesDto } from './appel-a-candidatures.dto';

describe('ChangeAppelACandidaturesDocumentDestinatairesDto', () => {
  it('should take each fonction once', () => {
    const body = {
      destinataires: [
        { civility: 'FEMALE', fonction: 'PROCUREUR_GENERAL' },
        { civility: 'MALE', fonction: 'DIRECTEUR_ENM' },
      ],
    };

    expect(ChangeAppelACandidaturesDocumentDestinatairesDto.schema.safeParse(body).error).toBeUndefined();
  });

  it('should refuse a fonction given twice since only one of its civilities would be printed', () => {
    const body = {
      destinataires: [
        { civility: 'FEMALE', fonction: 'PROCUREUR_GENERAL' },
        { civility: 'MALE', fonction: 'PROCUREUR_GENERAL' },
      ],
    };

    expect(ChangeAppelACandidaturesDocumentDestinatairesDto.schema.safeParse(body).error?.issues).toEqual([
      expect.objectContaining({
        message: "Une fonction ne peut figurer qu'une fois",
        path: ['destinataires'],
      }),
    ]);
  });
});
