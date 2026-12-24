import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { saveBlob } from '@/utils/file.utils';
import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';
import type { FoundApplicationDto } from '@api/types';

import { ApplicationSidePanel } from './ApplicationSidePanel';

const { errorToast } = vi.hoisted(() => ({ errorToast: vi.fn() }));
vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: errorToast }) }));
vi.mock('@/utils/file.utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/file.utils')>()),
  saveBlob: vi.fn(),
}));

const COMPLETE: FoundApplicationDto = {
  magistrat: {
    currentPosition: {
      function: { id: 'PP', label: 'Premier président' },
      jurisdiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
    },
    grade: 'HH',
    name: 'GAUTHIER Isabelle (ép. ROBERT)',
  },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  status: { id: 'ACTIVE', label: 'Candidature active' },
  submittedOn: { day: 2, month: 12, year: 2026 },
  modifiedOn: null,
  targetPosition: null,
  withdrawnOn: null,
  closedOn: null,
  contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
  spouse: { profession: 'Avocate', workplace: 'Barreau de Nice' },
  relatedMagistrats: [
    { firstName: 'Paul', lastName: 'Martin', relationship: 'Beau-frère' },
    { firstName: 'Claire', lastName: 'Gauthier', relationship: 'Sœur' },
  ],
  priorProfession: {
    profession: 'Greffière',
    workplace: 'Tribunal judiciaire de Grasse',
    endedOn: { day: 31, month: 8, year: 2010 },
  },
  attachment: { name: 'Curriculum vitae.pdf' },
  comment: 'Disponible dès le 1er septembre.\nMobilité géographique possible.',
  call: {
    deadline: { day: 15, month: 1, year: 2027 },
    id: 'call-1',
    label: 'Appel à candidatures général',
    publishedOn: { day: 1, month: 12, year: 2026 },
  },
};

function application(found: FoundApplicationDto) {
  return vi.spyOn($api.callsForApplications, 'findApplication').mockResolvedValue({ data: found } as never);
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ApplicationSidePanel applicationId="application-1" callId="call-1" onClose={vi.fn()} />
      </QueryClientProvider>
    </IntlProvider>,
  );
}

function section(name: string) {
  return within(screen.getByRole('region', { name }));
}

describe('ApplicationSidePanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('shows what the magistrat typed on the website of the CSM', async () => {
    const find = application(COMPLETE);
    renderPanel();

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
    expect(find).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ path: { applicationId: 'application-1', callId: 'call-1' } }),
    );
    expect(screen.getByText('HH').parentElement).toHaveTextContent(
      /^HH - Premier président Cour d'appel de Lyon$/,
    );
    expect(screen.getByText('Candidature active')).toBeInTheDocument();
    expect(screen.getByText('Déposée le 02/12/2026')).toBeInTheDocument();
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
    // a single call lists its own applications
    expect(screen.queryByRole('region', { name: 'Appel à candidatures' })).not.toBeInTheDocument();
  });

  it('says each section the magistrat left empty', async () => {
    application({ ...COMPLETE, comment: null, priorProfession: null, relatedMagistrats: [], spouse: null });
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

  it('gives the day of the last change and of the withdrawal of an application', async () => {
    application({
      ...COMPLETE,
      modifiedOn: { day: 4, month: 12, year: 2026 },
      status: { id: 'INACTIVE', label: 'Candidature retirée' },
      withdrawnOn: { day: 5, month: 12, year: 2026 },
    });
    renderPanel();

    expect(await screen.findByText('Candidature retirée')).toBeInTheDocument();
    expect(
      screen.getByText('Déposée le 02/12/2026, modifiée le 04/12/2026 et retirée le 05/12/2026'),
    ).toBeInTheDocument();
  });

  it('gives the day an application was closed, the panel opening from a link without the table', async () => {
    application({
      ...COMPLETE,
      closedOn: { day: 5, month: 12, year: 2026 },
      status: { id: 'CLOSED', label: 'Candidature close' },
    });
    renderPanel();

    expect(await screen.findByText('Candidature close')).toBeInTheDocument();
    expect(
      screen.getByText('Déposée le 02/12/2026 et close le 05/12/2026 par la nomination du magistrat'),
    ).toBeInTheDocument();
  });

  it('downloads the attachment under the name the server sends, a newer version having replaced it since the panel opened', async () => {
    application(COMPLETE);
    const file = new Blob(['PK']);
    const download = vi.spyOn($api.callsForApplications, 'findApplicationAttachment').mockResolvedValue({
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
        path: { applicationId: 'application-1', callId: 'call-1' },
      }),
    );
    expect(saveBlob).toHaveBeenCalledExactlyOnceWith(file, 'Lettre; motivation.docx');
  });

  it('downloads the attachment under the name the application gives it when the server sends none', async () => {
    application(COMPLETE);
    const file = new Blob(['%PDF']);
    vi.spyOn($api.callsForApplications, 'findApplicationAttachment').mockResolvedValue({
      data: file,
      response: new Response(null),
    } as never);
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    expect(saveBlob).toHaveBeenCalledExactlyOnceWith(file, 'Curriculum vitae.pdf');
  });

  it('keeps the focus on the attachment while it downloads, without downloading it twice', async () => {
    application(COMPLETE);
    const download = vi
      .spyOn($api.callsForApplications, 'findApplicationAttachment')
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

  it('lets another application download its attachment while the one of the previous application downloads', async () => {
    vi.spyOn($api.callsForApplications, 'findApplication').mockImplementation(
      async (options) =>
        ({
          data:
            options.path.applicationId === 'application-1'
              ? COMPLETE
              : { ...COMPLETE, attachment: { name: 'Lettre de motivation.pdf' } },
        }) as never,
    );
    const download = vi
      .spyOn($api.callsForApplications, 'findApplicationAttachment')
      .mockReturnValue(new Promise(() => {}) as never);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const panel = (applicationId: string) => (
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <QueryClientProvider client={client}>
          <ApplicationSidePanel applicationId={applicationId} callId="call-1" onClose={vi.fn()} />
        </QueryClientProvider>
      </IntlProvider>
    );
    const { rerender } = render(panel('application-2'));
    await screen.findByRole('button', { name: 'Lettre de motivation.pdf' });
    rerender(panel('application-1'));
    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    rerender(panel('application-2'));
    const button = await screen.findByRole('button', { name: 'Lettre de motivation.pdf' });
    expect(button).not.toHaveAttribute('aria-disabled');
    await userEvent.click(button);

    expect(download).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: { applicationId: 'application-2', callId: 'call-1' } }),
    );
  });

  it('tells the download of the attachment failed', async () => {
    application(COMPLETE);
    vi.spyOn($api.callsForApplications, 'findApplicationAttachment').mockImplementation(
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

  it('reloads the application after a download, the attachment it no longer has disappearing', async () => {
    vi.spyOn($api.callsForApplications, 'findApplication')
      .mockResolvedValueOnce({ data: COMPLETE } as never)
      .mockResolvedValue({ data: { ...COMPLETE, attachment: null } } as never);
    vi.spyOn($api.callsForApplications, 'findApplicationAttachment').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Curriculum vitae.pdf' }));

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Pièce jointe' })).not.toBeInTheDocument(),
    );
  });

  it('keeps the focus in the panel when the attachment being downloaded disappears, and tells the magistrat removed it', async () => {
    vi.spyOn($api.callsForApplications, 'findApplication')
      .mockResolvedValueOnce({ data: COMPLETE } as never)
      .mockResolvedValue({ data: { ...COMPLETE, attachment: null } } as never);
    vi.spyOn($api.callsForApplications, 'findApplicationAttachment').mockImplementation(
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
    vi.spyOn($api.callsForApplications, 'findApplication')
      .mockResolvedValueOnce({ data: COMPLETE } as never)
      .mockResolvedValueOnce({ data: { ...COMPLETE, attachment: null } } as never)
      .mockReturnValue(lastReload as never);
    vi.spyOn($api.callsForApplications, 'findApplicationAttachment').mockImplementation(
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

  it('sends to the support an attachment the application still has but the server cannot find', async () => {
    application(COMPLETE);
    vi.spyOn($api.callsForApplications, 'findApplicationAttachment').mockImplementation(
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
      .spyOn($api.callsForApplications, 'findApplication')
      .mockResolvedValueOnce({ data: COMPLETE } as never)
      .mockReturnValue(newerVersion as never);
    vi.spyOn($api.callsForApplications, 'findApplicationAttachment').mockImplementation(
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

  it('offers no download for an application without attachment', async () => {
    application({ ...COMPLETE, attachment: null });
    renderPanel();

    await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(screen.queryByRole('button', { name: /Curriculum vitae/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Pièce jointe' })).not.toBeInTheDocument();
  });

  it('says an application the call does not hold is not found', async () => {
    vi.spyOn($api.callsForApplications, 'findApplication').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    expect(await screen.findByRole('dialog', { name: 'Candidature introuvable' })).toBeInTheDocument();
  });

  it('offers to retry an application that failed to load', async () => {
    vi.spyOn($api.callsForApplications, 'findApplication')
      .mockImplementationOnce(async () => httpAssert(new Response(null, { status: 500 })) as never)
      .mockResolvedValue({ data: COMPLETE } as never);
    renderPanel();

    expect(await screen.findByText("La candidature n'a pas pu être chargée")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
  });
});
