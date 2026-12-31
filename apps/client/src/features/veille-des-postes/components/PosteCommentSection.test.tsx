import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { httpAssert } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundPosteCommentDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';
import type { CommentedPoste } from '@queries/veille-des-postes.queries';

import { PosteCommentSection } from './PosteCommentSection';

const ME = { firstName: 'Anne', id: 'me', lastName: 'Roy', role: 'SECRETARIAT_GENERAL' };

function found(comment: string | null): never {
  const lastChange =
    comment === null ? null : { at: new Date().toISOString(), by: { id: ME.id, name: 'Anne ROY' } };
  return { data: { comment, lastChange, maxLength: 50_000 } satisfies FoundPosteCommentDto } as never;
}

function notFound(): unknown {
  try {
    httpAssert(new Response(null, { status: 404 }));
  } catch (error) {
    return error;
  }
}

function renderSection(
  poste: CommentedPoste = { magistratId: 'magistrat', posteId: 1 },
  page: string = ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES,
) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  client.setQueryData(authKeys.introspectSession(), ME);
  const onDirtyChange = vi.fn();

  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[page]}>
          <PosteCommentSection onDirtyChange={onDirtyChange} poste={poste} />
        </MemoryRouter>
      </QueryClientProvider>
    </IntlProvider>,
  );

  return { client, onDirtyChange };
}

describe('PosteCommentSection', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps what is typed and the focus once the poste is gone but frees the side panel', async () => {
    const find = vi.spyOn($api.veilleDesPostes, 'findPosteComment').mockResolvedValue(found(null));
    const { client, onDirtyChange } = renderSection();
    const user = userEvent.setup();

    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), 'Souhaite partir');
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);

    find.mockRejectedValue(notFound());
    await client.invalidateQueries();

    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
    expect(screen.getByRole('textbox', { name: 'Commentaire' })).toHaveValue('Souhaite partir');
    expect(screen.getByRole('textbox', { name: 'Commentaire' })).toHaveFocus();

    await user.click(document.body);
    expect(screen.queryByText(/Cliquez sur Valider pour sauvegarder/)).not.toBeInTheDocument();
  });

  it('shows nothing when the poste is already gone at the first reading', async () => {
    vi.spyOn($api.veilleDesPostes, 'findPosteComment').mockRejectedValue(notFound());
    renderSection();

    await waitFor(() => expect(screen.queryByRole('heading')).not.toBeInTheDocument());
    expect(screen.queryByText("Le commentaire n'a pas pu être chargé")).not.toBeInTheDocument();
  });

  it('reads and writes the comment of a juridiction on the path of its juridiction', async () => {
    vi.spyOn($api.veilleDesPostes, 'findJuridictionComment').mockResolvedValue(found(null));
    const write = vi.spyOn($api.veilleDesPostes, 'writeJuridictionComment').mockResolvedValue({} as never);
    renderSection({ juridictionId: 'TJ  GRASSE' });
    const user = userEvent.setup();

    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), 'Intérim');
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    await waitFor(() =>
      expect(write).toHaveBeenCalledWith(
        expect.objectContaining({ body: { comment: 'Intérim' }, path: { juridictionId: 'TJ  GRASSE' } }),
      ),
    );
  });

  it('shows the comment trimmed as the API saved it', async () => {
    const find = vi.spyOn($api.veilleDesPostes, 'findPosteComment').mockResolvedValue(found(null));
    vi.spyOn($api.veilleDesPostes, 'writePosteComment').mockImplementation(async () => {
      find.mockResolvedValue(found('Souhaite partir'));
      return {} as never;
    });
    renderSection();
    const user = userEvent.setup();

    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), '  Souhaite partir  ');
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Commentaire' })).toHaveValue('Souhaite partir'),
    );
  });

  it('starts empty again once spaces only erased the comment', async () => {
    vi.spyOn($api.veilleDesPostes, 'findPosteComment').mockResolvedValue(found(null));
    vi.spyOn($api.veilleDesPostes, 'writePosteComment').mockResolvedValue({} as never);
    renderSection();
    const user = userEvent.setup();

    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), '   ');
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Commentaire' })).toHaveValue(''));
  });

  it('warns the secretariat that the membres read the comment', async () => {
    vi.spyOn($api.veilleDesPostes, 'findPosteComment').mockResolvedValue(found(null));
    renderSection();

    expect(await screen.findByRole('textbox', { name: 'Commentaire' })).toBeInTheDocument();
    expect(screen.getByText(/^Ce commentaire est visible par les membres/)).toBeInTheDocument();
  });

  it('shows the comment to a membre without letting them change it', async () => {
    vi.spyOn($api.veilleDesPostes, 'findPosteComment').mockResolvedValue(found('Souhaite partir'));
    renderSection(undefined, ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES);

    expect(await screen.findByText('Souhaite partir')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/visible par les membres/)).not.toBeInTheDocument();
  });
});
