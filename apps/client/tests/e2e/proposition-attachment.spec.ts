import { test } from '../fixtures';
import { fonctions, juridictions } from '../utils/seed';

test.describe('Pièces jointes de dossier de nomination', () => {
  test("j'ajoute, vois puis supprime une pièce jointe", async ({ app, sessions }) => {
    const session = await sessions.createOne({
      candidates: [
        {
          firstName: 'pierre',
          lastName: 'bourdieu',
          poste: { fonction: fonctions.PR, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
          targetPoste: { fonction: fonctions.PG, grade: 'G3', juridiction: juridictions['CA  LYON'] },
        },
      ],
    });

    await app.pages.session.goto(session.id);
    await app.pages.session.waitFor(session.name);

    const modal = await app.pages.session.openMagistratDetails('BOURDIEU PIERRE');

    const attachment = new File(['preuve'], 'preuve.pdf', { type: 'application/pdf' });
    await modal.addAttachment(attachment);

    await modal.attachment(attachment.name).waitFor();
    await modal.attachmentType('Fiche de juridiction').waitFor();
    await modal.attachmentAddedByMe().waitFor();

    await modal.deleteAttachment(attachment.name);

    await modal.attachment(attachment.name).waitFor({ state: 'detached' });
  });
});
