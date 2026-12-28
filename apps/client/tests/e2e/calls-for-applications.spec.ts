import type { CreateCallForApplicationsDto } from '../../src/generated/api/types';
import { expect, test } from '../fixtures';

test.describe('appels à candidatures', () => {
  test("je retrouve le poste profilé d'un appel précédent", async ({ app, http }) => {
    // Soit un appel précédent sur un poste de conseiller profilé
    const search = crypto.randomUUID();
    const precision = `chargé de mission ${search}`;
    await http.http.post('/api/calls-for-applications/v1', {
      data: {
        targetPositions: [{ adaptsGuidelines: false, position: 'COUNSELLOR', precision, profiled: true }],
        type: 'CCASS',
      } satisfies CreateCallForApplicationsDto,
    });

    // Quand je crée un appel de la Cour de cassation sur un conseiller profilé
    await app.page.goto('/secretariat-general/csm/appels-a-candidature/en-cours');
    await app.page.getByRole('button', { name: 'Créer un appel à candidatures' }).click();
    const modal = app.page.getByRole('dialog', { name: 'Créer un appel à candidatures' });
    await modal.getByRole('combobox', { name: /Type d'appel/ }).selectOption({ label: 'Cour de cassation' });
    await modal
      .getByRole('combobox', { exact: true, name: 'Intitulé du poste' })
      .selectOption('Conseiller (profilé)');

    // Et que je retrouve le poste précédent dans la liste
    await modal.getByRole('combobox', { name: /^Intitulé du poste profilé/ }).fill(search);
    await modal.getByRole('gridcell', { name: new RegExp(`^${precision}`) }).click();
    // Alors l'appel vise ce poste
    await expect(modal.getByText(/^L'appel vise un conseiller/)).toContainText(precision);
    await expect(modal.getByRole('button', { name: /^Corriger l'intitulé/ })).toBeVisible();

    // Et le tableau le montre dans les deux appels une fois le nouveau créé
    await modal.getByRole('button', { name: "Créer l'appel à candidatures" }).click();
    await modal.waitFor({ state: 'hidden' });
    // the tooltip of each badge holds the precision too
    await expect(app.page.getByText(new RegExp(`^Profilé ${precision}$`))).toHaveCount(2);
  });
});
