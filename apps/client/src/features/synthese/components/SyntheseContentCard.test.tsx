import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';

import { SyntheseContext } from '@/features/synthese/context/SyntheseContext';
import { makeSynthese } from '@/shared/storybook/synthese.fixtures';
import { ToastProvider } from '@/shared/ui/toast';

import { SyntheseContentCard } from './SyntheseContentCard';

function renderReadOnly(content: string) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <ToastProvider>
          <SyntheseContext
            value={{
              canWriteSynthese: false,
              nominationFileId: 'nomination-file-1',
              sessionId: 'session-1',
              synthese: makeSynthese({ synthese: { content } }),
            }}
          >
            <SyntheseContentCard />
          </SyntheseContext>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('SyntheseContentCard', () => {
  it('drops what the editor cannot produce before showing the synthèse to its readers', () => {
    const { container } = renderReadOnly(
      '<p onclick="alert(1)">Avis</p><img src="https://example.org/a.png" onerror="alert(2)"><script>alert(3)</script>',
    );
    const article = container.querySelector('article')!;

    expect(article.textContent).toBe('Avis');
    expect(article.querySelector('script')).toBeNull();
    expect(article.innerHTML).not.toMatch(/onclick|onerror/);
    expect(article.querySelector('img')?.getAttribute('src')).toBe('https://example.org/a.png');
  });

  it('lowers the synthèse titles under the card title', () => {
    const { container } = renderReadOnly('<h1>Parcours</h1><h3>Détail</h3>');

    expect(container.querySelector('article h3')?.textContent).toBe('Parcours');
    expect(container.querySelector('article h5')?.textContent).toBe('Détail');
  });
});
