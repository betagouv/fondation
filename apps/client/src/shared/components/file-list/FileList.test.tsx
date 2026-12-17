import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';

import { FileList, FileListItem } from './FileList';

function Block(props: { disabled?: boolean; names: string[]; onDelete?: () => void }) {
  return (
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr" timeZone="Europe/Paris">
      <QueryClientProvider client={new QueryClient()}>
        <section>
          <button type="button">Ajouter une pièce jointe</button>
          {props.names.length > 0 && (
            <FileList>
              {props.names.map((name) => (
                <FileListItem
                  addedAt="2026-12-01T09:00:00.000Z"
                  addedBy={null}
                  disabled={props.disabled}
                  key={name}
                  name={name}
                  onDelete={props.onDelete ?? (() => {})}
                  onDownload={() => {}}
                  onOpen={() => {}}
                />
              ))}
            </FileList>
          )}
        </section>
      </QueryClientProvider>
    </IntlProvider>
  );
}

const trash = (name: string) => screen.getByRole('button', { name: `Supprimer ${name}` });
/** the button that opens a file is named after the file without its extension */
const opener = (name: string) => screen.getByRole('button', { name: name.replace('.pdf', '') });

describe('FileList', () => {
  it.each([
    ['the next file', ['a.pdf', 'b.pdf', 'c.pdf'], 'b.pdf', ['a.pdf', 'c.pdf'], 'c.pdf'],
    [
      'the previous file once the last one is removed',
      ['a.pdf', 'b.pdf', 'c.pdf'],
      'c.pdf',
      ['a.pdf', 'b.pdf'],
      'b.pdf',
    ],
  ])('brings the focus of a removed file to %s', async (_, before, removed, after, focused) => {
    const view = render(<Block names={before} />);
    trash(removed).focus();

    view.rerender(<Block names={after} />);

    await waitFor(() => expect(opener(focused)).toHaveFocus());
  });

  it('brings the focus of the only file removed to the first control of its block', async () => {
    const view = render(<Block names={['a.pdf']} />);
    trash('a.pdf').focus();

    view.rerender(<Block names={[]} />);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Ajouter une pièce jointe' })).toHaveFocus(),
    );
  });

  it('leaves the focus where it is when another file is removed', async () => {
    const view = render(<Block names={['a.pdf', 'b.pdf']} />);
    trash('a.pdf').focus();

    view.rerender(<Block names={['a.pdf']} />);

    await Promise.resolve();
    expect(trash('a.pdf')).toHaveFocus();
  });

  it('brings the focus to the next file once the confirmation of the removal closed', async () => {
    const view = render(<Block names={['a.pdf', 'b.pdf']} />);
    const confirmation = document.body.appendChild(document.createElement('dialog'));
    confirmation.showModal();

    view.rerender(<Block names={['b.pdf']} />);
    // as the browser does when the button the confirmation gives the focus back to is gone
    (document.activeElement as HTMLElement | null)?.blur();
    confirmation.close();

    await waitFor(() => expect(opener('b.pdf')).toHaveFocus());
    confirmation.remove();
  });

  it('leaves the focus a confirmation opened elsewhere gives back once closed', async () => {
    const view = render(<Block names={['a.pdf', 'b.pdf']} />);
    const confirmation = document.body.appendChild(document.createElement('dialog'));
    confirmation.showModal();

    view.rerender(<Block names={['a.pdf']} />);
    screen.getByRole('button', { name: 'Ajouter une pièce jointe' }).focus();
    confirmation.close();

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByRole('button', { name: 'Ajouter une pièce jointe' })).toHaveFocus();
    confirmation.remove();
  });

  it('keeps a file waiting for an action reachable by the keyboard without acting', () => {
    const onDelete = vi.fn();
    render(<Block disabled names={['a.pdf']} onDelete={onDelete} />);

    trash('a.pdf').click();

    expect(trash('a.pdf')).toBeEnabled();
    expect(trash('a.pdf')).toHaveAttribute('aria-disabled', 'true');
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('brings the focus of a removed file to the next one while its buttons wait for the removal', async () => {
    const view = render(<Block disabled names={['a.pdf', 'b.pdf']} />);
    trash('a.pdf').focus();

    view.rerender(<Block disabled names={['b.pdf']} />);

    await waitFor(() => expect(opener('b.pdf')).toHaveFocus());
  });
});
