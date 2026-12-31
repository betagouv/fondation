import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import { saveBlob } from '@/utils/file.utils';
import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';
import type { FoundCandidatureDto } from '@api/types';

import { CandidatureSidePanel } from './CandidatureSidePanel';

const { errorToast } = vi.hoisted(() => ({ errorToast: vi.fn() }));
vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: errorToast }) }));
vi.mock('@/utils/file.utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/file.utils')>()),
  saveBlob: vi.fn(),
}));

const COMPLETE: FoundCandidatureDto = {
  appel: {
    deadline: { day: 15, month: 1, year: 2027 },
    id: 'appel-1',
    label: 'Appel à candidatures général',
    publishedOn: { day: 1, month: 12, year: 2026 },
  },
  attachment: { name: 'Curriculum vitae.pdf' },
  closedOn: null,
  comment: 'Disponible dès le 1er septembre.\nMobilité géographique possible.',
  contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
  magistrat: {
    currentPoste: {
      fonction: { id: 'PP', label: 'Premier président' },
      juridiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
    },
    grade: 'HH',
    name: 'GAUTHIER Isabelle (ép. ROBERT)',
  },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  modifiedOn: null,
  priorProfession: {
    endedOn: { day: 31, month: 8, year: 2010 },
    profession: 'Greffière',
    workplace: 'Tribunal judiciaire de Grasse',
  },
  relatedMagistrats: [
    { firstName: 'Paul', lastName: 'Martin', relationship: 'Beau-frère' },
    { firstName: 'Claire', lastName: 'Gauthier', relationship: 'Sœur' },
  ],
  sgComment: { comment: null, lastChange: null, maxLength: 500 },
  spouse: { profession: 'Avocate', workplace: 'Barreau de Nice' },
  status: { id: 'ACTIVE', label: 'Candidature active' },
  submittedOn: { day: 2, month: 12, year: 2026 },
  targetPoste: null,
  withdrawnOn: null,
};

function candidature(found: FoundCandidatureDto) {
  return vi.spyOn($api.appelsACandidatures, 'findCandidature').mockResolvedValue({ data: found } as never);
}

function renderPanel(onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <DataMemoryRouter>
          <ConfirmModalProvider>
            <CandidatureSidePanel appelId="appel-1" candidatureId="candidature-1" onClose={onClose} />
          </ConfirmModalProvider>
        </DataMemoryRouter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

function section(name: string) {
  return within(screen.getByRole('region', { name }));
}

describe('CandidatureSidePanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('shows what the magistrat typed on the website of the CSM', async () => {
    const find = candidature(COMPLETE);
    renderPanel();

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
    expect(find).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ path: { appelId: 'appel-1', candidatureId: 'candidature-1' } }),
    );
    expect(screen.getByText('HH').parentElement).toHaveTextContent(
      /^HH - Premier président Cour d'appel de Lyon$/,
    );
    expect(screen.getByText('Candidature active')).toBeInTheDocument();
    expect(screen.getByText('Candidature active').closest('[tabindex="0"]')).toHaveAccessibleDescription(
      'Candidature déposée le 02/12/2026',
    );
    expect(
      section('Coordonnées saisies sur le site du CSM').getByText('isabelle.gauthier@example.fr'),
    ).toBeInTheDocument();
    expect(section('Coordonnées saisies sur le site du CSM').getByText('06 12 34 56 78')).toBeInTheDocument();
    expect(section('Conjoint').getByText('Avocate')).toBeInTheDocument();
    expect(section('Conjoint').getByText('Barreau de Nice')).toBeInTheDocument();
    expect(
      section('Magistrats parents ou alliés')
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Martin PaulBeau-frère', 'Gauthier ClaireSœur']);
    expect(section('Profession antérieure').getByText('Greffière')).toBeInTheDocument();
    expect(section('Profession antérieure').getByText('Tribunal judiciaire de Grasse')).toBeInTheDocument();
    expect(section('Profession antérieure').getByText('31/08/2010')).toBeInTheDocument();
    expect(
      section('Commentaire du magistrat').getByText(
        'Disponible dès le 1er septembre. Mobilité géographique possible.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Appel à candidatures' })).not.toBeInTheDocument();
  });

  it('says each section the magistrat left empty', async () => {
    candidature({ ...COMPLETE, comment: null, priorProfession: null, relatedMagistrats: [], spouse: null });
    renderPanel();

    await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(section('Conjoint').getByText('Aucun conjoint déclaré')).toBeInTheDocument();
    expect(
      section('Magistrats parents ou alliés').getByText('Aucun magistrat parent ou allié déclaré'),
    ).toBeInTheDocument();
    expect(
      section('Profession antérieure').getByText('Aucune profession antérieure déclarée'),
    ).toBeInTheDocument();
    expect(section('Commentaire du magistrat').getByText('Aucun commentaire')).toBeInTheDocument();
  });

  it('gives the day of the last change and of the withdrawal of a candidature', async () => {
    candidature({
      ...COMPLETE,
      modifiedOn: { day: 4, month: 12, year: 2026 },
      status: { id: 'INACTIVE', label: 'Candidature retirée' },
      withdrawnOn: { day: 5, month: 12, year: 2026 },
    });
    renderPanel();

    expect(await screen.findByText('Candidature retirée')).toBeInTheDocument();
    expect(screen.getByText('Candidature retirée').closest('[tabindex="0"]')).toHaveAccessibleDescription(
      'Candidature déposée le 02/12/2026, modifiée le 04/12/2026 et retirée le 05/12/2026',
    );
  });

  it('gives the day a candidature was closed, the panel opening from a link without the table', async () => {
    candidature({
      ...COMPLETE,
      closedOn: { day: 5, month: 12, year: 2026 },
      status: { id: 'CLOSED', label: 'Candidature close' },
    });
    renderPanel();

    expect(await screen.findByText('Candidature close')).toBeInTheDocument();
    expect(screen.getByText('Candidature close').closest('[tabindex="0"]')).toHaveAccessibleDescription(
      'Candidature déposée le 02/12/2026 et close le 05/12/2026 par la nomination du magistrat',
    );
  });

  it('downloads the attachment under the name the server sends, a newer version having replaced it since the panel opened', async () => {
    candidature(COMPLETE);
    const file = new Blob(['PK']);
    const download = vi.spyOn($api.appelsACandidatures, 'findCandidatureAttachment').mockResolvedValue({
      data: file,
      response: new Response(null, {
        headers: { 'content-disposition': 'attachment; filename="Lettre; motivation.docx"' },
      }),
    } as never);
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    expect(download).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        parseAs: 'blob',
        path: { appelId: 'appel-1', candidatureId: 'candidature-1' },
      }),
    );
    expect(saveBlob).toHaveBeenCalledExactlyOnceWith(file, 'Lettre; motivation.docx');
  });

  it('downloads the attachment under the name the candidature gives it when the server sends none', async () => {
    candidature(COMPLETE);
    const file = new Blob(['%PDF']);
    vi.spyOn($api.appelsACandidatures, 'findCandidatureAttachment').mockResolvedValue({
      data: file,
      response: new Response(null),
    } as never);
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    expect(saveBlob).toHaveBeenCalledExactlyOnceWith(file, 'Curriculum vitae.pdf');
  });

  it('keeps the focus on the attachment while it downloads, without downloading it twice', async () => {
    candidature(COMPLETE);
    const download = vi
      .spyOn($api.appelsACandidatures, 'findCandidatureAttachment')
      .mockReturnValue(new Promise(() => {}) as never);
    renderPanel();
    const button = await screen.findByRole('button', { name: 'Curriculum vitae.pdf' });
    button.focus();

    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    await userEvent.keyboard('{Enter}');

    expect(button).toHaveFocus();
    expect(download).toHaveBeenCalledOnce();
  });

  it('lets another candidature download its attachment while the one of the previous candidature downloads', async () => {
    vi.spyOn($api.appelsACandidatures, 'findCandidature').mockImplementation(
      async (options) =>
        ({
          data:
            options.path.candidatureId === 'candidature-1'
              ? COMPLETE
              : { ...COMPLETE, attachment: { name: 'Lettre de motivation.pdf' } },
        }) as never,
    );
    const download = vi
      .spyOn($api.appelsACandidatures, 'findCandidatureAttachment')
      .mockReturnValue(new Promise(() => {}) as never);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const panel = (candidatureId: string) => (
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <QueryClientProvider client={client}>
          <DataMemoryRouter>
            <ConfirmModalProvider>
              <CandidatureSidePanel appelId="appel-1" candidatureId={candidatureId} onClose={vi.fn()} />
            </ConfirmModalProvider>
          </DataMemoryRouter>
        </QueryClientProvider>
      </IntlProvider>
    );
    const { rerender } = render(panel('candidature-2'));
    await screen.findByRole('button', { name: 'Lettre de motivation.pdf' });
    rerender(panel('candidature-1'));
    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    rerender(panel('candidature-2'));
    const button = await screen.findByRole('button', { name: 'Lettre de motivation.pdf' });
    expect(button).not.toHaveAttribute('aria-disabled');
    await userEvent.click(button);

    expect(download).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: { appelId: 'appel-1', candidatureId: 'candidature-2' } }),
    );
  });

  it('tells the download of the attachment failed', async () => {
    candidature(COMPLETE);
    vi.spyOn($api.appelsACandidatures, 'findCandidatureAttachment').mockImplementation(
      async () => httpAssert(new Response(null, { status: 500 })) as never,
    );
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    await waitFor(() =>
      expect(errorToast).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: 'Le téléchargement de "Curriculum vitae.pdf" a échoué' }),
      ),
    );
    expect(saveBlob).not.toHaveBeenCalled();
  });

  it('reloads the candidature after a download, the attachment it no longer has disappearing', async () => {
    vi.spyOn($api.appelsACandidatures, 'findCandidature')
      .mockResolvedValueOnce({ data: COMPLETE } as never)
      .mockResolvedValue({ data: { ...COMPLETE, attachment: null } } as never);
    vi.spyOn($api.appelsACandidatures, 'findCandidatureAttachment').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Pièce jointe' })).not.toBeInTheDocument(),
    );
  });

  it('keeps the focus in the panel when the attachment being downloaded disappears, and tells the magistrat removed it', async () => {
    vi.spyOn($api.appelsACandidatures, 'findCandidature')
      .mockResolvedValueOnce({ data: COMPLETE } as never)
      .mockResolvedValue({ data: { ...COMPLETE, attachment: null } } as never);
    vi.spyOn($api.appelsACandidatures, 'findCandidatureAttachment').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2, name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toHaveFocus(),
    );
    expect(errorToast).toHaveBeenCalledExactlyOnceWith({
      description: '"Curriculum vitae.pdf" ne fait plus partie de sa candidature.',
      title: 'Le magistrat a retiré sa pièce jointe',
    });
  });

  it('tells the magistrat removed the attachment even when its button is gone before the download ends', async () => {
    const { promise: lastReload, resolve } = Promise.withResolvers<unknown>();
    vi.spyOn($api.appelsACandidatures, 'findCandidature')
      .mockResolvedValueOnce({ data: COMPLETE } as never)
      .mockResolvedValueOnce({ data: { ...COMPLETE, attachment: null } } as never)
      .mockReturnValue(lastReload as never);
    vi.spyOn($api.appelsACandidatures, 'findCandidatureAttachment').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Pièce jointe' })).not.toBeInTheDocument(),
    );
    resolve({ data: { ...COMPLETE, attachment: null } });

    await waitFor(() =>
      expect(errorToast).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: 'Le magistrat a retiré sa pièce jointe' }),
      ),
    );
  });

  it('sends to the support an attachment the candidature still has but the server cannot find', async () => {
    candidature(COMPLETE);
    vi.spyOn($api.appelsACandidatures, 'findCandidatureAttachment').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    await waitFor(() =>
      expect(errorToast).toHaveBeenCalledExactlyOnceWith({
        description: 'La pièce jointe est introuvable. Prévenez le support (code 404).',
        title: 'Le téléchargement de "Curriculum vitae.pdf" a échoué',
      }),
    );
  });

  it('leaves the focus where the user moved it when the attachment disappears', async () => {
    const { promise: newerVersion, resolve } = Promise.withResolvers<unknown>();
    const find = vi
      .spyOn($api.appelsACandidatures, 'findCandidature')
      .mockResolvedValueOnce({ data: COMPLETE } as never)
      .mockReturnValue(newerVersion as never);
    vi.spyOn($api.appelsACandidatures, 'findCandidatureAttachment').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));
    await waitFor(() => expect(find).toHaveBeenCalledTimes(2));
    const close = screen.getByRole('button', { name: 'Fermer' });
    close.focus();
    resolve({ data: { ...COMPLETE, attachment: null } });

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Pièce jointe' })).not.toBeInTheDocument(),
    );
    expect(close).toHaveFocus();
  });

  it('offers no download for a candidature without attachment', async () => {
    candidature({ ...COMPLETE, attachment: null });
    renderPanel();

    await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(screen.queryByRole('button', { name: /Curriculum vitae/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Pièce jointe' })).not.toBeInTheDocument();
  });

  it('stays open while a comment is not saved and closes once it is cancelled', async () => {
    candidature(COMPLETE);
    const onClose = vi.fn();
    renderPanel(onClose);
    const user = userEvent.setup();
    await user.type(
      await screen.findByRole('textbox', {
        name: 'Commentaire du secrétariat général, 500 caractères maximum',
      }),
      'À vérifier',
    );

    expect(screen.getByRole('button', { name: 'Fermer' })).toBeDisabled();
    await user.keyboard('{Escape}');
    await user.click(document.body);
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    await user.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('counts the characters typed in the comment', async () => {
    candidature(COMPLETE);
    renderPanel();
    const field = await screen.findByRole('textbox', { name: /^Commentaire du secrétariat général/ });
    expect(screen.getByText('0 / 500')).toBeInTheDocument();

    await userEvent.setup().type(field, 'À vérifier');
    expect(screen.getByText('10 / 500')).toBeInTheDocument();
  });

  it('tells who changed the comment last once it is saved', async () => {
    candidature(COMPLETE);
    vi.spyOn($api.appelsACandidatures, 'writeCandidatureSgComment').mockImplementation((async () => {
      candidature({
        ...COMPLETE,
        sgComment: {
          comment: 'À vérifier',
          lastChange: { at: '2026-12-07T10:00:00.000Z', by: { id: 'agent', name: 'Sophie BERNARD' } },
          maxLength: 500,
        },
      });
      return {};
    }) as never);
    renderPanel();
    const user = userEvent.setup();
    const name = /^Commentaire du secrétariat général/;
    await user.type(await screen.findByRole('textbox', { name }), 'À vérifier');
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(await screen.findByText(/^Modifié le 07\/12\/2026/)).toHaveTextContent('Sophie BERNARD');
    expect(screen.getByRole('textbox', { name })).toHaveValue('À vérifier');
  });

  it('keeps the focus in the panel once the comment is saved by keyboard', async () => {
    candidature(COMPLETE);
    vi.spyOn($api.appelsACandidatures, 'writeCandidatureSgComment').mockResolvedValue({} as never);
    renderPanel();
    const user = userEvent.setup();
    const name = /^Commentaire du secrétariat général/;
    await user.type(await screen.findByRole('textbox', { name }), 'À vérifier');
    screen.getByRole('button', { name: 'Valider' }).focus();
    await user.keyboard('{Enter}');

    await waitFor(() => expect(screen.getByRole('group', { name })).toHaveFocus());
  });

  it('keeps the comment typed when it could not be saved', async () => {
    candidature(COMPLETE);
    vi.spyOn($api.appelsACandidatures, 'writeCandidatureSgComment').mockImplementation(
      async () => httpAssert(new Response(null, { status: 500 })) as never,
    );
    renderPanel();
    const user = userEvent.setup();
    const field = await screen.findByRole('textbox', { name: /^Commentaire du secrétariat général/ });
    await user.type(field, 'À vérifier');
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(await screen.findByText("Échec de l'enregistrement. Réessayez.")).toBeInTheDocument();
    expect(field).toHaveValue('À vérifier');
  });

  it('says a candidature the appel does not hold is not found', async () => {
    vi.spyOn($api.appelsACandidatures, 'findCandidature').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    expect(await screen.findByRole('dialog', { name: 'Candidature introuvable' })).toBeInTheDocument();
  });

  it('offers to retry a candidature that failed to load', async () => {
    vi.spyOn($api.appelsACandidatures, 'findCandidature')
      .mockImplementationOnce(async () => httpAssert(new Response(null, { status: 500 })) as never)
      .mockResolvedValue({ data: COMPLETE } as never);
    renderPanel();

    expect(await screen.findByText("La candidature n'a pas pu être chargée")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
  });
});
