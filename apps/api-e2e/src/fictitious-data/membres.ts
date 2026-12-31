import type { TestSteps } from '../steps.ts';
import type { Account } from './accounts.ts';
import type { Proposition } from './sessions.ts';

/** set once the dossiers are affected: a rapporteur in place then shows the warning */
export async function writeMembreExclusions(
  steps: TestSteps,
  { deporte, membre, propositions }: { deporte: Account; membre: Account; propositions: readonly Proposition[] },
): Promise<void> {
  const own = propositions.filter(({ rapporteurs }) => rapporteurs.some(({ id }) => id === membre.id));
  const juridictionIds = own.flatMap(({ content }) => content.juridictions.targeted?.id ?? []);
  const path = { userId: membre.id };

  await steps.membres.excludeJuridictions({
    body: { juridictionIds: [...new Set(juridictionIds)].slice(0, 2) },
    path,
    throwOnError: true,
  });
  await steps.membres.excludeMagistrats({
    body: { magistratIds: [own[0]!.content.detectedMagistratId!] },
    path,
    throwOnError: true,
  });
  await steps.membres.updateTitre({ body: { titre: 'Conseiller' }, path, throwOnError: true });
  await steps.membres.updateTitreDeDeport({
    body: { titreDeDeport: 'Mme la conseillère' },
    path: { userId: deporte.id },
    throwOnError: true,
  });
}
