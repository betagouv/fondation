import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  it('leaves the caret where it was put back while the page lost a media on saving', async () => {
    const { read, write } = await openPageWithForeignMedia(`<p>Étapes</p>${FOREIGN_MEDIA}<p>Suite</p>`);
    read.mockResolvedValue(helpPage('<p>Étapes :</p><p>Suite</p>'));
    const save = Promise.withResolvers<never>();
    write.mockReturnValue(save.promise as never);

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' :');
    await userEvent.click(saveButton());
    await putCaretIn('Suite', 3);
    save.resolve(written(2));
    await screen.findByText(/ont été retirées$/);
    await waitFor(() => expect(screen.queryByAltText('Logo')).not.toBeInTheDocument());

    expect(editor()).toHaveFocus();
    await userEvent.keyboard('-');
    expect(paragraphs()).toEqual(['Étapes :', 'Sui-te']);
  });

  it('leaves the caret in its paragraph when a callout before it held nothing but a removed media', async () => {
    const { read, write } = await openPageWithForeignMedia(
      `<p>Étapes</p><aside data-kind="tip">${FOREIGN_MEDIA}</aside><p>Suite</p>`,
    );
    read.mockResolvedValue(helpPage('<p>Étapes :</p><aside data-kind="tip"></aside><p>Suite</p>'));
    write.mockResolvedValue(written(2));

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' :');
    await putCaretIn('Suite', 3);
    await userEvent.click(saveButton());
    await waitFor(() => expect(screen.queryByAltText('Logo')).not.toBeInTheDocument());

    editor().focus();
    await userEvent.keyboard('-');
    expect(paragraphs()).toEqual(['Étapes :', '', 'Sui-te']);
  });

  it('keeps the space typed last and the way back to the former text when the page loses a media on saving', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes </p>'));
    write.mockResolvedValue(written(2));

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' ');
    await userEvent.click(saveButton());
    await waitFor(() => expect(screen.queryByAltText('Logo')).not.toBeInTheDocument());

    editor().focus();
    await userEvent.keyboard('et');
    expect(paragraphs()).toEqual(['Étapes et']);
    for (let step = 0; step < 3; step++)
      await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(paragraphs()).toEqual(['Étapes']);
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

  it('keeps a text pasted at the very moment the page comes back without a media', async () => {
    const { read, write } = await openPageWithForeignMedia();
    read.mockResolvedValue(helpPage('<p>Étapes :</p>'));
    const save = Promise.withResolvers<never>();
    write.mockReturnValue(save.promise as never);

    await putCaretIn('Étapes', 6);
    await userEvent.keyboard(' :');
    await userEvent.click(saveButton());
    save.resolve(written(2));
    fireEvent.paste(editor(), {
      clipboardData: { files: [], getData: (type: string) => (type === 'text/plain' ? ' collé' : '') },
    });
    await screen.findByText(/ont été retirées$/);

    expect(paragraphs()).toEqual(['Étapes : collé']);
    await waitFor(() => expect(saveButton()).toBeEnabled());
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
    const upload = Promise.withResolvers<never>();
    const include = vi
      .spyOn($api.help, 'includeFilesInHelpPageContent')
      .mockReturnValue(upload.promise as never);

    await putCaretIn('Suite', 5);
    await userEvent.upload(
      screen.getByLabelText('Ajouter une image ou une vidéo', { selector: 'input' }),
      new File(['video'], 'demo.mp4', { type: 'video/mp4' }),
    );
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await putCaretIn('Étapes', 3);
    await userEvent.click(saveButton());
    await screen.findByText(/ont été retirées$/);
    const { name } = include.mock.lastCall![0].body.files[0] as File;
    upload.resolve({
      data: { items: [{ id: 'uploaded-1', name, url: 'https://storage.test/demo.mp4' }] },
    } as never);

    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
    expect(write.mock.lastCall?.[0].body.content).toMatch(/<p>Suite<\/p><video data-file-id="uploaded-1"/);
  });
});
