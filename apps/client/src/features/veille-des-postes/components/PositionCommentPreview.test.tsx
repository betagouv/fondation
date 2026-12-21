import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { PositionCommentPreview } from './PositionCommentPreview';

function renderPreview(page: string, isCut: boolean) {
  const onOpen = vi.fn();
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter initialEntries={[page]}>
        <PositionCommentPreview
          commentPreview={{ isCut, text: 'Souhaite partir…' }}
          onOpen={onOpen}
          openLabel="Lire le commentaire du poste de CARON Hélène"
        />
      </MemoryRouter>
    </IntlProvider>,
  );
  return onOpen;
}

describe('PositionCommentPreview', () => {
  it('opens a cut comment to a member', () => {
    const onOpen = renderPreview(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES, true);

    fireEvent.click(screen.getByRole('button', { name: 'Lire le commentaire du poste de CARON Hélène' }));

    expect(onOpen).toHaveBeenCalledOnce();
  });

  it.each([
    ['a member reads whole in the bubble', ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES, false],
    ['the secretariat opens with its pencil', ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, true],
  ])('adds no link to a comment %s', (_, page, isCut) => {
    renderPreview(page, isCut);

    expect(screen.getByRole('img', { name: 'Commentaire' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
