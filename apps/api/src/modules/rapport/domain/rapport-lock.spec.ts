import { rapportAttachmentsVisibility, rapportLock } from './rapport-lock';

const impersonation = { impersonatorId: 'admin-1' };

describe('rapportLock', () => {
  it('lets a rapporteur edit their rapport in an open session', () => {
    expect(rapportLock({ isOpen: true }, { impersonation: undefined })).toBeNull();
  });

  it('locks every rapport once the session is closed', () => {
    expect(rapportLock({ isOpen: false }, { impersonation: undefined })).toBe('CLOSED_SESSION');
  });

  it('locks the rapport of a rapporteur for the admin impersonating them', () => {
    expect(rapportLock({ isOpen: true }, { impersonation })).toBe('IMPERSONATION');
  });
});

describe('rapportAttachmentsVisibility', () => {
  it('lets a rapporteur open the attachments of their rapport', () => {
    expect(rapportAttachmentsVisibility({ impersonation: undefined, role: 'MEMBRE_COMMUN' })).toBe('VISIBLE');
  });

  it('keeps them private from the admin impersonating the rapporteur', () => {
    expect(rapportAttachmentsVisibility({ impersonation, role: 'MEMBRE_COMMUN' })).toBe('PRIVATE');
  });

  it('leaves them closed to the secretariat', () => {
    expect(
      rapportAttachmentsVisibility({ impersonation: undefined, role: 'SECRETARIAT_GENERAL' }),
    ).toBeNull();
  });
});
