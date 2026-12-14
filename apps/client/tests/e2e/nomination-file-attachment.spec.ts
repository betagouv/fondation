import { test } from '../fixtures';
import { functions, jurisdictions } from '../utils/seed';

test.describe('Pièces jointes de dossier de nomination', () => {
  test.setTimeout(30_000);

  test("j'ajoute, vois puis supprime une pièce jointe", async ({ app, sessions }) => {
    // Soit une session avec un dossier de nomination
    const session = await sessions.createOne({
      candidates: [
        {
          firstName: 'pierre',
          lastName: 'bourdieu',
          position: { function: functions.PR, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
          targetPosition: { function: functions.PG, grade: 'G3', jurisdiction: jurisdictions['CA  LYON'] },
        },
      ],
    });

    await app.pages.session.goto(session.id);
    await app.pages.session.waitFor(session.name);

    // Quand j'ouvre le détail du magistrat
    const modal = await app.pages.session.openMagistratDetails('BOURDIEU PIERRE');

    // Et que j'ajoute une pièce jointe
    const attachment = new File(['preuve'], 'preuve.pdf', { type: 'application/pdf' });
    await modal.addAttachment(attachment);

    // Alors la pièce jointe est visible avec son type et son auteur
    await modal.attachment(attachment.name).waitFor();
    await modal.attachmentType('Fiche de juridiction').waitFor();
    await modal.attachmentAddedByMe().waitFor();

    // Quand je supprime la pièce jointe
    await modal.deleteAttachment(attachment.name);

    // Alors elle n'est plus visible
    await modal.attachment(attachment.name).waitFor({ state: 'detached' });
  });
});
