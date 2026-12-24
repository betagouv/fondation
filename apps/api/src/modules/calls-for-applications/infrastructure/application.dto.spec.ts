import { SendApplicationDto } from './application.dto';

// of no RFC 9562 version nor variant: Postgres takes it, and so does ParseUUIDPipe on the routes of the public API
const UNVERSIONED_ID = '00000000-0000-0000-0000-000000000001';

const DEPOSIT = {
  callForApplications: { id: '0b3c5a3e-4f0e-4c4b-9d6e-2a1f7c8d9e10' },
  magistrat: { id: '6f1d2c3b-4a5e-4f60-8b7a-1c2d3e4f5a6b' },
  target: { id: 'TJ  LYON' },
  status: 'SUBMITTED',
  submittedAt: '2026-12-03T10:15:00+01:00',
  changedAt: '2026-12-05T18:42:00+01:00',
  magistratStatus: 'VERIFIED',
  contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
  spouse: null,
  relatedMagistrats: [],
  priorProfession: null,
  attachment: null,
};

describe('SendApplicationDto', () => {
  it('should take the identifier of an attachment as its route took it', () => {
    const body = { ...DEPOSIT, attachment: { id: UNVERSIONED_ID, name: 'Curriculum vitae.pdf' } };

    expect(SendApplicationDto.schema.safeParse(body).error).toBeUndefined();
  });

  it.each(['callForApplications', 'magistrat'] as const)(
    'should take the identifier of its %s as the routes of the public API take one',
    (field) => {
      const body = { ...DEPOSIT, [field]: { id: UNVERSIONED_ID } };

      expect(SendApplicationDto.schema.safeParse(body).error).toBeUndefined();
    },
  );

  it.each([
    ['a contact', { contact: { ...DEPOSIT.contact, phone: '06 12\u0000 34' } }],
    ['a target', { target: { id: 'TJ  LY\u0000ON' } }],
  ])('should refuse %s with a NUL byte', (_, field) => {
    expect(SendApplicationDto.schema.safeParse({ ...DEPOSIT, ...field }).success).toBe(false);
  });

  it.each([
    ['left out', {}],
    ['null', { comment: null }],
    ['blank', { comment: '  ' }],
  ])('should take a comment %s as none', (_, comment) => {
    expect(SendApplicationDto.schema.parse({ ...DEPOSIT, ...comment }).comment).toBeNull();
  });

  it('should count a line break sent as CRLF as one character', () => {
    const comment = `${'a'.repeat(1_985)}${'\r\n'.repeat(10)}a`;

    expect(SendApplicationDto.schema.parse({ ...DEPOSIT, comment }).comment).toBe(
      `${'a'.repeat(1_985)}${'\n'.repeat(10)}a`,
    );
  });

  it('should take a comment of 2000 characters once trimmed', () => {
    const body = { ...DEPOSIT, comment: ` ${'a'.repeat(2_000)} ` };

    expect(SendApplicationDto.schema.parse(body).comment).toBe('a'.repeat(2_000));
  });

  it('should refuse a comment of 2001 characters', () => {
    const body = { ...DEPOSIT, comment: 'a'.repeat(2_001) };

    expect(SendApplicationDto.schema.safeParse(body).success).toBe(false);
  });
});
