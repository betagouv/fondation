import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import * as $api from '@api/sdk';
import type { DetailedHelpPageDto, WrittenHelpPageContentDto } from '@api/types';

import { AdminHelpPage } from './AdminHelpPage';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
// jsdom cannot measure the caret the editor scrolls to
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
document.elementFromPoint = () => null;

const FOREIGN_MEDIA =
  '<img alt="Capture de staging" data-file-id="staging-1" src="https://staging.test/capture.png">' +
  '<img alt="Logo" src="https://ailleurs.test/logo.png">';

function helpPage(content: string): never {
  return {
    data: {
      content,
      screenshots: [],
      updatedAt: '2026-12-21T09:00:00.000Z',
      updatedBy: null,
    } satisfies DetailedHelpPageDto,
  } as never;
}

function written(removedMediaCount: number): never {
  return { data: { removedMediaCount } satisfies WrittenHelpPageContentDto } as never;
}

async function openPageWithForeignMedia() {
  vi.spyOn($api.auth, 'introspectSession').mockResolvedValue({ data: null } as never);
  const read = vi
    .spyOn($api.help, 'detailHelpPage')
    .mockResolvedValueOnce(helpPage(`<p>Étapes</p>${FOREIGN_MEDIA}`));
  const write = vi.spyOn($api.help, 'writeHelpPageContent');

  const router = createMemoryRouter([{ element: <AdminHelpPage />, path: '/' }]);
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <ConfirmModalProvider>
            <RouterProvider router={router} />
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
  await screen.findByAltText('Capture de staging');

  return { read, write };
}

const editor = () => screen.getByRole('textbox', { name: "Rédiger le centre d'aide" });
const saveButton = () => screen.getByRole('button', { name: 'Enregistrer' });

describe('AdminHelpPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('tells how many images and videos the page lost on saving, and shows it without them', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes</p><p>Suite</p>'));
    write.mockResolvedValue(written(2));

    await userEvent.type(editor(), 'Suite');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());

    expect(
      await screen.findByText("2 images ou vidéos ne viennent pas du centre d'aide et ont été retirées"),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ajoutez-les en collant ou en glissant le fichier lui-même.'),
    ).toBeInTheDocument();
    expect(screen.queryByAltText('Capture de staging')).not.toBeInTheDocument();
    expect(editor()).toHaveTextContent('Suite');
    expect(saveButton()).toBeDisabled();
  });

  it('keeps what is typed while the page is saved, even when it lost a media', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes</p><p>Suite</p>'));
    const save = Promise.withResolvers<never>();
    write.mockReturnValue(save.promise as never);

    await userEvent.type(editor(), 'Suite');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await userEvent.type(editor(), ' et fin');
    save.resolve(written(1));

    expect(
      await screen.findByText("Une image ou une vidéo ne vient pas du centre d'aide et a été retirée"),
    ).toBeInTheDocument();
    expect(editor()).toHaveTextContent('Suite et fin');
    expect(saveButton()).toBeEnabled();
  });

  it('keeps the text on screen when the page saved without a media cannot be read again', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockRejectedValue(new Error('read failed'));
    write.mockResolvedValue(written(2));

    await userEvent.type(editor(), 'Suite');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());

    expect(await screen.findByText(/ont été retirées$/)).toBeInTheDocument();
    expect(editor()).toHaveTextContent('Suite');
  });

  it('keeps an image still on its way when the page saved without a media comes back', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes</p><p>Suite</p>'));
    write.mockResolvedValue(written(2));
    const upload = Promise.withResolvers<never>();
    vi.spyOn($api.help, 'includeFilesInHelpPageContent').mockReturnValue(upload.promise as never);

    await userEvent.type(editor(), 'Suite');
    await userEvent.upload(
      screen.getByLabelText('Ajouter une image ou une vidéo', { selector: 'input' }),
      new File(['image'], 'capture.png', { type: 'image/png' }),
    );
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await screen.findByText(/ont été retirées$/);
    upload.resolve({
      data: { items: [{ id: 'uploaded-1', name: 'capture.png', url: 'https://storage.test/capture.png' }] },
    } as never);

    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
    expect(write.mock.lastCall?.[0].body.content).toContain('data-file-id="uploaded-1"');
  });
});
