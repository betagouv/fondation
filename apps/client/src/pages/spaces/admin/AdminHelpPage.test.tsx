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

function helpPage(content: string, screenshots: DetailedHelpPageDto['screenshots'] = []): never {
  return {
    data: {
      content,
      screenshots,
      updatedAt: '2026-12-21T09:00:00.000Z',
      updatedBy: null,
    } satisfies DetailedHelpPageDto,
  } as never;
}

function written(removedMediaCount: number): never {
  return { data: { removedMediaCount } satisfies WrittenHelpPageContentDto } as never;
}

async function openPageWithForeignMedia(content = `<p>Étapes</p>${FOREIGN_MEDIA}`) {
  vi.spyOn($api.auth, 'introspectSession').mockResolvedValue({ data: null } as never);
  const read = vi.spyOn($api.help, 'detailHelpPage').mockResolvedValueOnce(helpPage(content));
  const write = vi.spyOn($api.help, 'writeHelpPageContent');

  const router = createMemoryRouter(
    [
      { element: <AdminHelpPage />, path: '/aide' },
      { element: <p>Page d'accueil</p>, path: '/' },
    ],
    { initialEntries: ['/aide'] },
  );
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
const paragraphs = () => [...editor().querySelectorAll('p')].map((paragraph) => paragraph.textContent);
// jsdom has no layout to turn a click into a caret
async function putCaretIn(text: string, offset: number) {
  editor().focus();
  getSelection()?.collapse(screen.getByText(text).firstChild, offset);
  await new Promise((resolve) => document.addEventListener('selectionchange', resolve, { once: true }));
}
const saveButton = () => screen.getByRole('button', { name: 'Enregistrer' });

// a video on its way, whose upload ends when the returned function is called
async function uploadVideo() {
  const upload = Promise.withResolvers<never>();
  const include = vi
    .spyOn($api.help, 'includeFilesInHelpPageContent')
    .mockReturnValue(upload.promise as never);
  await userEvent.upload(
    screen.getByLabelText('Ajouter une image ou une vidéo', { selector: 'input' }),
    new File(['video'], 'demo.mp4', { type: 'video/mp4' }),
  );
  await waitFor(() => expect(saveButton()).toBeEnabled());

  return () => {
    const { name } = include.mock.lastCall![0].body.files[0] as File;
    upload.resolve({
      data: { items: [{ id: 'uploaded-1', name, url: 'https://storage.test/demo.mp4' }] },
    } as never);
  };
}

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

  it('shows the kept images with their new links when the page loses a media on saving', async () => {
    const kept = (url: string) => `<img alt="Capture" data-file-id="uploaded-1" src="${url}">`;
    const { read, write } = await openPageWithForeignMedia(
      `<p>Étapes</p>${kept('https://storage.test/expired')}${FOREIGN_MEDIA}`,
    );
    read.mockResolvedValue(
      helpPage(`<p>Étapes :</p>${kept('https://storage.test/expired')}`, [
        { id: 'uploaded-1', name: 'capture.png', url: 'https://storage.test/fresh' },
      ]),
    );
    write.mockResolvedValue(written(2));

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' :');
    await userEvent.click(saveButton());

    await waitFor(() => expect(screen.queryByAltText('Logo')).not.toBeInTheDocument());
    expect(screen.getByAltText('Capture')).toHaveAttribute('src', 'https://storage.test/fresh');
  });

  it('offers no way to throw the writing away while it is being saved', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes</p>'));
    const save = Promise.withResolvers<never>();
    write.mockReturnValue(save.promise as never);
    const discardButton = screen.getByRole('button', { name: 'Abandonner' });

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' :');
    await waitFor(() => expect(discardButton).toBeEnabled());
    await userEvent.click(saveButton());
    expect(discardButton).toBeDisabled();

    save.reject(new Error('save failed'));
    await waitFor(() => expect(discardButton).toBeEnabled());
  });

  it('holds the departure of a page that lost a media on saving, then lets it go', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes :</p>'));
    write.mockResolvedValue(written(2));

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' :');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(screen.getByRole('link', { name: 'Accueil' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer et quitter' }));

    expect(await screen.findByText(/ont été retirées$/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByAltText('Logo')).not.toBeInTheDocument());
    expect(paragraphs()).toEqual(['Étapes :']);
    expect(screen.queryByText("La page n'a pas pu être enregistrée")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Accueil' }));
    expect(await screen.findByText("Page d'accueil")).toBeInTheDocument();
    expect(write).toHaveBeenCalledOnce();
  });

  it('lets nobody use the editor nor the tabs while the page is saved and read again', async () => {
    const { read, write } = await openPageWithForeignMedia();
    const reread = Promise.withResolvers<never>();
    read.mockReturnValue(reread.promise as never);
    write.mockResolvedValue(written(0));
    const tabs = screen.getByRole('tablist');
    const panel = screen.getByRole('tabpanel');

    await userEvent.type(editor(), 'Suite');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect(tabs).not.toHaveAttribute('inert');
    expect(panel).not.toHaveAttribute('inert');

    await userEvent.click(saveButton());
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    // jsdom does not enforce it: the attribute is all there is to check
    expect(tabs).toHaveAttribute('inert');
    expect(panel).toHaveAttribute('inert');

    reread.resolve(helpPage('<p>Étapes</p><p>Suite</p>'));
    await waitFor(() => expect(panel).not.toHaveAttribute('inert'));
    expect(tabs).not.toHaveAttribute('inert');
  });

  it('holds a departure asked during the save when the page loses a media before the answer', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes :</p>'));
    const save = Promise.withResolvers<never>();
    write.mockReturnValueOnce(save.promise as never);

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' :');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await userEvent.click(screen.getByRole('link', { name: 'Accueil' }));
    const saveAndLeave = await screen.findByRole('button', { name: 'Enregistrer et quitter' });
    save.resolve(written(2));
    await screen.findByText(/ont été retirées$/);
    await userEvent.click(saveAndLeave);

    await waitFor(() => expect(saveAndLeave).not.toBeInTheDocument());
    expect(screen.queryByText("Page d'accueil")).not.toBeInTheDocument();

    // the departure held once does not hold the next ones
    write.mockResolvedValue(written(0));
    await userEvent.type(editor(), 'Suite');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(screen.getByRole('link', { name: 'Accueil' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer et quitter' }));
    expect(await screen.findByText("Page d'accueil")).toBeInTheDocument();
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('writes the page once when the departure is confirmed before the end of the save', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes :</p>'));
    const save = Promise.withResolvers<never>();
    write.mockReturnValue(save.promise as never);

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' :');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await userEvent.click(screen.getByRole('link', { name: 'Accueil' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer et quitter' }));
    save.resolve(written(2));

    expect(await screen.findAllByText(/ont été retirées$/)).toHaveLength(1);
    expect(write).toHaveBeenCalledOnce();
    await waitFor(() => expect(saveButton()).toBeDisabled());
    expect(screen.queryByText("Page d'accueil")).not.toBeInTheDocument();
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

  it('keeps a video still on its way in its place when the page saved without a media comes back', async () => {
    const { read, write } = await openPageWithForeignMedia(`<p>Étapes</p>${FOREIGN_MEDIA}<p>Suite</p>`);
    read.mockResolvedValue(helpPage('<p>Étapes</p><p>Suite</p>'));
    write.mockResolvedValue(written(2));

    await putCaretIn('Suite', 5);
    const endUpload = await uploadVideo();
    await putCaretIn('Étapes', 3);
    await userEvent.click(saveButton());
    await screen.findByText(/ont été retirées$/);
    endUpload();

    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
    expect(write.mock.lastCall?.[0].body.content).toMatch(/<p>Suite<\/p><video data-file-id="uploaded-1"/);
  });

  it('keeps a video whose upload ends while the page that lost a media is saved', async () => {
    const { read, write } = await openPageWithForeignMedia(`<p>Étapes</p>${FOREIGN_MEDIA}<p>Suite</p>`);
    read.mockResolvedValue(helpPage('<p>Étapes</p><p>Suite</p>'));
    const save = Promise.withResolvers<never>();
    write.mockReturnValueOnce(save.promise as never).mockResolvedValue(written(2));

    await putCaretIn('Suite', 5);
    const endUpload = await uploadVideo();
    await userEvent.click(saveButton());
    endUpload();
    await waitFor(() => expect(editor().querySelector('video[data-file-id="uploaded-1"]')).not.toBeNull());
    save.resolve(written(2));
    await screen.findByText(/ont été retirées$/);

    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
    expect(write.mock.lastCall?.[0].body.content).toMatch(/<p>Suite<\/p><video data-file-id="uploaded-1"/);
  });

  it('saves a video whose upload ended during the save before the departure that waited for it', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes</p>'));
    const save = Promise.withResolvers<never>();
    write.mockReturnValueOnce(save.promise as never).mockResolvedValue(written(0));

    const endUpload = await uploadVideo();
    await userEvent.click(saveButton());
    await userEvent.click(screen.getByRole('link', { name: 'Accueil' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer et quitter' }));
    endUpload();
    await waitFor(() => expect(editor().querySelector('video[data-file-id="uploaded-1"]')).not.toBeNull());
    expect(write).toHaveBeenCalledOnce();
    save.resolve(written(0));

    expect(await screen.findByText("Page d'accueil")).toBeInTheDocument();
    expect(write).toHaveBeenCalledTimes(2);
    expect(write.mock.lastCall?.[0].body.content).toContain('data-file-id="uploaded-1"');
  });
});
