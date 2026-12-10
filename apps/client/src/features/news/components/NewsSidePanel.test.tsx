import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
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

// jsdom implements no IntersectionObserver: the test scrolls to the end of the list itself.
// Like a browser, an observer reports at once an end of the list already in view.
class EndOfListObserver {
  static inView = false;
  static readonly observing = new Set<EndOfListObserver>();
  target?: Element;

  constructor(readonly callback: IntersectionObserverCallback) {}

  disconnect() {
    EndOfListObserver.observing.delete(this);
  }

  observe(target: Element) {
    this.target = target;
    EndOfListObserver.observing.add(this);
    if (EndOfListObserver.inView) this.report();
  }

  report() {
    this.callback(
      [{ isIntersecting: true, target: this.target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}
vi.stubGlobal('IntersectionObserver', EndOfListObserver);

function scrollToEndOfList() {
  EndOfListObserver.inView = true;
  act(() => EndOfListObserver.observing.forEach((observer) => observer.report()));
}

/** a while later, as over the network: the panel renders its loading in between */
function failLater(): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('Internal Server Error')), 10));
}

const FIRST_PAGE: ListedNewsEditionsDto = {
  currentPageIndex: 1,
  items: [
    {
      previousEdition: { publishedOn: { day: 18, month: 11, year: 2026 } },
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
      previousEdition: null,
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
      previousEdition: null,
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
    EndOfListObserver.inView = false;
    EndOfListObserver.observing.clear();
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

  it('greets the reader with the news since the previous edition, without a date for the oldest', async () => {
    newsEditions(FIRST_PAGE);
    await openPanel();
    await screen.findByRole('article', { name: 'Les nouveautés du 1er décembre 2026' });

    expect(
      edition('Les nouveautés du 1er décembre 2026').getByText(
        'Bonjour, voici les dernières améliorations apportées à Fondation depuis le 18 novembre 2026.',
      ),
    ).toBeVisible();
    expect(
      edition('Les nouveautés du 18 novembre 2026').getByText(
        'Bonjour, voici les dernières améliorations apportées à Fondation.',
      ),
    ).toBeVisible();
    expect(
      edition('Les nouveautés du 18 novembre 2026').getByRole('link', { name: "centre d'aide" }),
    ).toHaveAttribute('href', ROUTE_PATHS.HELP);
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

  it('shows an edition once when a deployment shifted the pages while the panel was open', async () => {
    newsEditions(FIRST_OF_TWO_PAGES, { ...LAST_PAGE, items: [FIRST_PAGE.items[1]!, ...LAST_PAGE.items] });
    const panel = await openPanel();
    await within(panel).findByRole('article', { name: 'Les nouveautés du 18 novembre 2026' });

    scrollToEndOfList();

    await within(panel).findByRole('article', { name: 'Les nouveautés du 4 novembre 2026' });
    expect(
      within(panel)
        .getAllByRole('heading', { level: 3 })
        .map((title) => title.textContent),
    ).toEqual([
      'Les nouveautés du 1er décembre 2026',
      'Les nouveautés du 18 novembre 2026',
      'Les nouveautés du 4 novembre 2026',
    ]);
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

  it('keeps the focus on "Voir les éditions précédentes" while they load, without asking for them twice', async () => {
    const list = newsEditions(FIRST_OF_TWO_PAGES).mockReturnValue(new Promise(() => {}) as never);
    const panel = await openPanel();
    const showMore = await within(panel).findByRole('button', { name: 'Voir les éditions précédentes' });
    // a browser scrolls the focused element into view: the end of the list must not hold it
    showMore.focus();
    scrollToEndOfList();

    await waitFor(() => expect(showMore).toHaveAttribute('aria-disabled', 'true'));
    await userEvent.keyboard('{Enter}');

    expect(showMore).toHaveFocus();
    expect(showMore).toBeEnabled();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('observes an end of the list that holds nothing to focus', async () => {
    newsEditions(FIRST_OF_TWO_PAGES);
    const panel = await openPanel();
    await within(panel).findByRole('button', { name: 'Voir les éditions précédentes' });

    expect([...EndOfListObserver.observing].map((observer) => observer.target)).toEqual([
      expect.any(HTMLElement),
    ]);
    expect([...EndOfListObserver.observing][0]!.target).toBeEmptyDOMElement();
  });

  it('stops loading the earlier editions once they fail, and offers to retry them', async () => {
    const list = newsEditions(FIRST_OF_TWO_PAGES).mockImplementation(failLater);
    const panel = await openPanel();
    await within(panel).findByRole('article', { name: 'Les nouveautés du 18 novembre 2026' });

    scrollToEndOfList();

    expect(
      await within(panel).findByText("Les éditions précédentes n'ont pas pu être chargées"),
    ).toBeVisible();
    expect(list).toHaveBeenCalledTimes(2);
    list.mockResolvedValueOnce({ data: LAST_PAGE } as never);
    await userEvent.click(within(panel).getByRole('button', { name: 'Réessayer' }));
    expect(
      await within(panel).findByRole('article', { name: 'Les nouveautés du 4 novembre 2026' }),
    ).toBeVisible();
  });

  it('loads no earlier edition once closed', async () => {
    const list = newsEditions(FIRST_OF_TWO_PAGES, LAST_PAGE);
    const panel = await openPanel();
    await within(panel).findByRole('article', { name: 'Les nouveautés du 18 novembre 2026' });

    await userEvent.click(within(panel).getByRole('button', { name: 'Fermer' }));
    // the closed panel slides out of the screen, its end of list still within the margin of the observer
    scrollToEndOfList();

    expect(list).toHaveBeenCalledOnce();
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
