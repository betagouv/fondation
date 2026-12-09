import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NewsPanelProvider } from '../context/news-panel.context';
import { frFormat } from '@/i18n/formats';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { ListedNewsEditionsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { NewsHeaderButton } from './NewsHeaderButton';
import { NewsSidePanel } from './NewsSidePanel';

// jsdom implements no IntersectionObserver: the test reports the end of the list in view itself
const endOfListObservers: IntersectionObserverCallback[] = [];
vi.stubGlobal(
  'IntersectionObserver',
  class {
    constructor(callback: IntersectionObserverCallback) {
      endOfListObservers.push(callback);
    }
    disconnect() {}
    observe() {}
  },
);

function scrollToEndOfList() {
  act(() =>
    endOfListObservers.at(-1)?.(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    ),
  );
}

const FIRST_PAGE: ListedNewsEditionsDto = {
  currentPageIndex: 1,
  items: [
    {
      publishedOn: { day: 1, month: 12, year: 2026 },
      sections: [
        {
          category: { id: 'FEATURE', label: 'Nouvelles fonctionnalités' },
          news: [
            {
              help: true,
              id: 'FON-950',
              route: ROUTE_PATHS.MEMBER.MAGISTRAT_SEARCH,
              screenshot: { alt: 'La recherche d’un magistrat par son nom', url: 'https://api.test/FON-950' },
              text: 'Vous pouvez **rechercher un magistrat** depuis le header.',
            },
          ],
        },
        {
          category: { id: 'FIX', label: 'Corrections' },
          news: [
            {
              help: false,
              id: 'FON-951',
              route: null,
              screenshot: null,
              text: 'Le tri des dossiers suit à nouveau l’ordre protocolaire.',
            },
          ],
        },
      ],
    },
    {
      publishedOn: { day: 18, month: 11, year: 2026 },
      sections: [
        {
          category: { id: 'IMPROVEMENT', label: 'Améliorations' },
          news: [
            {
              help: false,
              id: 'FON-930',
              route: null,
              screenshot: null,
              text: 'Les pièces jointes s’ouvrent dans un nouvel onglet.',
            },
          ],
        },
      ],
    },
  ],
  totalCount: 2,
};

const FIRST_OF_TWO_PAGES: ListedNewsEditionsDto = { ...FIRST_PAGE, nextPageIndex: 2, totalCount: 3 };

const LAST_PAGE: ListedNewsEditionsDto = {
  currentPageIndex: 2,
  items: [
    {
      publishedOn: { day: 4, month: 11, year: 2026 },
      sections: [
        {
          category: { id: 'FIX', label: 'Corrections' },
          news: [
            {
              help: false,
              id: 'FON-910',
              route: null,
              screenshot: null,
              text: 'Les comptes rendus s’impriment à nouveau en entier.',
            },
          ],
        },
      ],
    },
  ],
  totalCount: 3,
};

function newsEditions(...pages: ListedNewsEditionsDto[]) {
  const list = vi.spyOn($api.news, 'listNewsEditions');
  for (const page of pages) list.mockResolvedValueOnce({ data: page } as never);
  return list;
}

async function openPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(authKeys.introspectSession(), {
    firstName: 'Nadia',
    id: 'user-1',
    role: 'MEMBRE_COMMUN',
  });
  render(
    <QueryClientProvider client={client}>
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <MemoryRouter>
          <NewsPanelProvider>
            <NewsHeaderButton />
            <NewsSidePanel />
          </NewsPanelProvider>
        </MemoryRouter>
      </IntlProvider>
    </QueryClientProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Nouveautés' }));
  return screen.getByRole('dialog', { name: 'Nouveautés' });
}

function edition(name: string) {
  return within(screen.getByRole('article', { name }));
}

describe('NewsSidePanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists the editions of the first page, each with the sections the API sends in its order', async () => {
    const list = newsEditions(FIRST_PAGE);
    await openPanel();

    expect(await screen.findByRole('article', { name: 'Les nouveautés du 1er décembre 2026' })).toBeVisible();
    expect(list).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ query: { limit: 5, page: 1 } }));
    expect(
      edition('Les nouveautés du 1er décembre 2026')
        .getAllByRole('heading', { level: 4 })
        .map((heading) => heading.textContent),
    ).toEqual(['Nouvelles fonctionnalités', 'Corrections']);
    expect(edition('Les nouveautés du 18 novembre 2026').getByText('Améliorations')).toBeVisible();
  });

  it('links a news to its screen and to the help center, under its screenshot', async () => {
    newsEditions(FIRST_PAGE);
    await openPanel();
    const latest = within(
      await screen.findByRole('article', { name: 'Les nouveautés du 1er décembre 2026' }),
    );

    expect(latest.getAllByRole('link', { name: 'Voir' }).map((link) => link.getAttribute('href'))).toEqual([
      ROUTE_PATHS.MEMBER.MAGISTRAT_SEARCH,
    ]);
    expect(
      latest.getAllByRole('link', { name: "Centre d'aide" }).map((link) => link.getAttribute('href')),
    ).toEqual([ROUTE_PATHS.HELP]);
    expect(latest.getByRole('img', { name: 'La recherche d’un magistrat par son nom' })).toHaveAttribute(
      'src',
      'https://api.test/FON-950',
    );
    expect(latest.getByRole('link', { name: 'Donner mon avis' })).toHaveAttribute('href', ROUTE_PATHS.SURVEY);
  });

  it('closes when a link leads to another screen', async () => {
    newsEditions(FIRST_PAGE);
    const panel = await openPanel();

    await userEvent.click(await within(panel).findByRole('link', { name: 'Voir' }));

    // the closed panel stays in the page, inert, to slide out
    expect(panel).toHaveAttribute('inert');
  });

  it('loads the earlier editions once the end of the list comes into view, until the last page', async () => {
    const list = newsEditions(FIRST_OF_TWO_PAGES, LAST_PAGE);
    const panel = await openPanel();
    await within(panel).findByRole('article', { name: 'Les nouveautés du 18 novembre 2026' });

    scrollToEndOfList();

    expect(
      await within(panel).findByRole('article', { name: 'Les nouveautés du 4 novembre 2026' }),
    ).toBeVisible();
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ query: { limit: 5, page: 2 } }));
    expect(within(panel).queryByRole('button', { name: 'Voir les éditions précédentes' })).toBeNull();
  });

  it('loads the earlier editions from a button, then moves the focus to the first of them', async () => {
    newsEditions(FIRST_OF_TWO_PAGES, LAST_PAGE);
    const panel = await openPanel();

    await userEvent.click(
      await within(panel).findByRole('button', { name: 'Voir les éditions précédentes' }),
    );

    expect(
      await within(panel).findByRole('heading', { name: 'Les nouveautés du 4 novembre 2026' }),
    ).toHaveFocus();
  });

  it('says when no news has been published yet', async () => {
    newsEditions({ currentPageIndex: 1, items: [], totalCount: 0 });
    const panel = await openPanel();

    expect(await within(panel).findByText('Aucune nouveauté pour le moment.')).toBeVisible();
  });

  it('offers to retry when the editions could not be loaded', async () => {
    const list = newsEditions();
    list.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ data: FIRST_PAGE } as never);
    const panel = await openPanel();

    expect(await within(panel).findByText("Les nouveautés n'ont pas pu être chargées")).toBeVisible();
    await userEvent.click(within(panel).getByRole('button', { name: 'Réessayer' }));

    expect(
      await within(panel).findByRole('article', { name: 'Les nouveautés du 1er décembre 2026' }),
    ).toBeVisible();
  });
});
