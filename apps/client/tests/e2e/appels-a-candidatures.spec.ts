import type { CreateAppelACandidaturesDto } from '../../src/generated/api/types';
import { expect, test } from '../fixtures';

test.describe('appels à candidatures', () => {
  test("je retrouve le poste profilé d'un appel précédent", async ({ app, http }) => {
    const search = crypto.randomUUID();
    const precision = `chargé de mission ${search}`;
    await http.http.post('/api/appels-a-candidatures/v1', {
      data: {
        targetPostes: [
          { adaptsLignesDirectricesDeGestion: false, fonction: 'CONSEILLER', precision, profiled: true },
        ],
        type: 'CCASS',
      } satisfies CreateAppelACandidaturesDto,
    });

    await app.page.goto('/secretariat-general/csm/appels-a-candidature/en-cours');
    await app.page.getByRole('button', { name: 'Créer un appel à candidatures' }).click();
    const modal = app.page.getByRole('dialog', { name: 'Créer un appel à candidatures' });
    await modal.getByRole('combobox', { name: /Type d'appel/ }).selectOption({ label: 'Cour de cassation' });
    await modal
      .getByRole('combobox', { exact: true, name: 'Intitulé du poste' })
      .selectOption('Conseiller (profilé)');

    await modal.getByRole('combobox', { name: /^Intitulé du poste profilé/ }).fill(search);
    await modal.getByRole('gridcell', { name: new RegExp(`^${precision}`) }).click();
    await expect(modal.getByText(/^L'appel vise un conseiller/)).toContainText(precision);
    await expect(modal.getByRole('button', { name: /^Corriger l'intitulé/ })).toBeVisible();

    await modal.getByRole('button', { name: "Créer l'appel à candidatures" }).click();
    await modal.waitFor({ state: 'hidden' });
    // the tooltip of each badge holds the precision too
    await expect(app.page.getByText(new RegExp(`^Profilé ${precision}$`))).toHaveCount(2);
  });
});
