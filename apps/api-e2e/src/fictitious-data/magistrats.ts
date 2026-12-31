import type { TestSteps } from '../steps.ts';
import type { CandidatSite } from './candidat-site.ts';

/** phone numbers, and addresses the site could not recognise: one attached to a magistrat, two left to handle */
export async function writeMagistratContacts(
  admin: TestSteps,
  site: CandidatSite,
  [first, second]: readonly { id: string }[],
): Promise<void> {
  for (const [magistrat, body] of [
    [first!, { label: 'Portable', number: '06 00 00 00 01' }],
    [first!, { label: 'Secrétariat', number: '01 00 00 00 02' }],
    [second!, { label: null, number: '06 00 00 00 03' }],
  ] as const) {
    await admin.magistrats.addMagistratPhoneNumber({ body, path: { magistratId: magistrat.id }, throwOnError: true });
  }

  const attached = 'adresse.personnelle@exemple.fr';
  for (const email of [attached, 'adresse.inconnue@exemple.fr', 'ancienne.adresse@exemple.fr']) {
    await site.identify(email);
  }
  const { data } = await admin.magistrats.listUnrecognisedMagistratEmails({
    query: { limit: 200 },
    throwOnError: true,
  });
  await admin.magistrats.attachUnrecognisedMagistratEmail({
    body: { magistratId: first!.id },
    path: { id: data.items.find(({ email }) => email === attached)!.id },
    throwOnError: true,
  });
}
