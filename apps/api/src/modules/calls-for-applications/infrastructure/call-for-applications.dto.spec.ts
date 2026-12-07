import { ChangeCallForApplicationsDocumentRecipientsDto } from './call-for-applications.dto';

describe('ChangeCallForApplicationsDocumentRecipientsDto', () => {
  it('should take each office once', () => {
    const body = {
      recipients: [
        { civility: 'FEMALE', office: 'PROSECUTOR_GENERAL' },
        { civility: 'MALE', office: 'ENM_DIRECTOR' },
      ],
    };

    expect(ChangeCallForApplicationsDocumentRecipientsDto.schema.safeParse(body).error).toBeUndefined();
  });

  it('should refuse an office given twice since only one of its civilities would be printed', () => {
    const body = {
      recipients: [
        { civility: 'FEMALE', office: 'PROSECUTOR_GENERAL' },
        { civility: 'MALE', office: 'PROSECUTOR_GENERAL' },
      ],
    };

    expect(ChangeCallForApplicationsDocumentRecipientsDto.schema.safeParse(body).error?.issues).toEqual([
      expect.objectContaining({ message: "Une fonction ne peut figurer qu'une fois", path: ['recipients'] }),
    ]);
  });
});
