import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TipTapEditor } from './TipTapEditor';

vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: vi.fn() }) }));
// jsdom cannot measure the caret the editor scrolls to
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
document.elementFromPoint = () => null;

function renderEditor(props: Partial<ComponentProps<typeof TipTapEditor>>) {
  const editorWith = (more: Partial<ComponentProps<typeof TipTapEditor>>) => (
    <IntlProvider defaultLocale="fr" locale="fr">
      <h2 id="title">Rapport</h2>
      <TipTapEditor ariaLabelledby="title" value="<p>Avis</p>" {...props} {...more} />
    </IntlProvider>
  );
  const { rerender } = render(editorWith({}));

  return { rerender: (more: Partial<ComponentProps<typeof TipTapEditor>>) => rerender(editorWith(more)) };
}

describe('TipTapEditor', () => {
  afterEach(() => vi.useRealTimers());

  it('tells the text could not be saved and sends it again on demand', async () => {
    const onRetry = vi.fn();
    renderEditor({ onRetry, saveStatus: 'failed' });
    await screen.findByRole('textbox', { name: 'Rapport' });

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('tells a keystroke waits for its save, then what the caller says of it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) });
    const onChange = vi.fn();
    const { rerender } = renderEditor({ onChange, saveStatus: 'saved' });
    const editor = await screen.findByRole('textbox', { name: 'Rapport' });

    await user.type(editor, ' favorable');

    expect(screen.getByText('Enregistrement…')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(onChange).toHaveBeenCalledOnce();
    expect(screen.getByText('Enregistré')).toBeInTheDocument();

    rerender({ saveStatus: 'saving' });
    expect(screen.getByText('Enregistrement…')).toBeInTheDocument();

    // the text read again may lag behind the screen: only the caller knows it is saved
    rerender({ saveStatus: 'saved', value: '<p>Avis</p>' });
    expect(screen.getByText('Enregistré')).toBeInTheDocument();
  });

  it('stops writing and drops the keystroke waiting for its save once the text turns read-only', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) });
    const onChange = vi.fn();
    const { rerender } = renderEditor({ onChange, saveStatus: 'saved' });
    const editor = await screen.findByRole('textbox', { name: 'Rapport' });

    await user.type(editor, ' favorable');
    rerender({ onChange, readOnly: true, saveStatus: 'saved' });
    await act(() => vi.advanceTimersByTimeAsync(2_000));

    expect(onChange).not.toHaveBeenCalled();
    expect(editor).toHaveAttribute('contenteditable', 'false');
    expect(editor).toHaveTextContent('favorable');
  });

  it('tells a read-only text not saved, without a way to send it again', async () => {
    renderEditor({ onRetry: vi.fn(), readOnly: true, saveStatus: 'failed' });
    await screen.findByRole('textbox', { name: 'Rapport' });

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  it('offers no way to send again a text that was saved', async () => {
    renderEditor({ onRetry: vi.fn(), saveStatus: 'saved' });
    await screen.findByRole('textbox', { name: 'Rapport' });

    expect(screen.getByText('Enregistré')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  describe('without a save status', () => {
    it('announces no save on a text never written', async () => {
      renderEditor({ value: undefined });

      expect(await screen.findByRole('textbox', { name: 'Rapport' })).toHaveTextContent('');
      expect(screen.queryByText('Enregistrement…')).not.toBeInTheDocument();
      expect(screen.getByText('Enregistré')).toBeInTheDocument();
    });

    it('announces the save still to come of a text just emptied', async () => {
      renderEditor({ value: '<p>Avis favorable</p>' });
      const editor = await screen.findByRole('textbox', { name: 'Rapport' });
      expect(screen.getByText('Enregistré')).toBeInTheDocument();

      await userEvent.clear(editor);

      expect(await screen.findByText('Enregistrement…')).toBeInTheDocument();
      expect(editor).toHaveTextContent('');
    });

    it('announces no save once the address of a screenshot has been renewed', async () => {
      const commentAt = (address: string) =>
        `<p>Avis</p><img src="${address}" data-file-id="file-1" data-file-name="capture.png">`;
      const { rerender } = renderEditor({ value: commentAt('https://api.test/expired') });
      const editor = await screen.findByRole('textbox', { name: 'Rapport' });

      rerender({ value: commentAt('https://api.test/renewed') });

      expect(screen.queryByText('Enregistrement…')).not.toBeInTheDocument();
      expect(screen.getByText('Enregistré')).toBeInTheDocument();

      await userEvent.clear(editor);

      expect(await screen.findByText('Enregistrement…')).toBeInTheDocument();
    });
  });
});
