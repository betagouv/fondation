import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SaveStatus } from './SaveStatusNotice';
import { TipTapEditor } from './TipTapEditor';

vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: vi.fn() }) }));
// jsdom cannot measure the caret the editor scrolls to
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
document.elementFromPoint = () => null;

type EditorProps = Partial<
  Pick<ComponentProps<typeof TipTapEditor>, 'onChange' | 'readOnly' | 'value'> & {
    onRetry: () => void;
    saveStatus: SaveStatus;
  }
>;

function renderEditor(props: EditorProps) {
  const editorWith = (more: EditorProps) => (
    <IntlProvider defaultLocale="fr" locale="fr">
      <h2 id="title">Rapport</h2>
      <TipTapEditor
        ariaLabelledby="title"
        onRetry={undefined}
        saveStatus="saved"
        value="<p>Avis</p>"
        {...props}
        {...more}
      />
    </IntlProvider>
  );
  const { rerender } = render(editorWith({}));

  return { rerender: (more: EditorProps) => rerender(editorWith(more)) };
}

describe('TipTapEditor', () => {
  afterEach(() => vi.useRealTimers());

  it('tells the text could not be saved and sends it again on demand, back to the text', async () => {
    const onRetry = vi.fn();
    const { rerender } = renderEditor({ onRetry, saveStatus: 'failed' });
    const editor = await screen.findByRole('textbox', { name: 'Rapport' });

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    rerender({ onRetry, saveStatus: 'saving' });

    expect(onRetry).toHaveBeenCalledOnce();
    await waitFor(() => expect(editor).toHaveFocus());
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

  it('tells the words typed just before the text turned read-only not saved, without a way to send them again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) });
    const { rerender } = renderEditor({ onRetry: vi.fn(), saveStatus: 'saved' });
    const editor = await screen.findByRole('textbox', { name: 'Rapport' });

    await user.type(editor, ' favorable');
    rerender({ onRetry: vi.fn(), readOnly: true, saveStatus: 'saved' });
    await act(() => vi.advanceTimersByTimeAsync(2_000));

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  it('tells nothing of the save of a text turned read-only with nothing waiting to be sent', async () => {
    const { rerender } = renderEditor({ saveStatus: 'saved' });
    await screen.findByRole('textbox', { name: 'Rapport' });

    rerender({ readOnly: true, saveStatus: 'saved' });

    expect(screen.queryByText('Enregistré')).not.toBeInTheDocument();
    expect(screen.queryByText('Non enregistré')).not.toBeInTheDocument();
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
});
