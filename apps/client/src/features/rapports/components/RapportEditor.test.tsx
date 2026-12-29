import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/shared/ui/toast';
import { failureWith } from '@/test-utils/http-failure';
import * as $api from '@api/sdk';

import { RapportEditor } from './RapportEditor';

async function attachScreenshot() {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <ToastProvider>
          <RapportEditor
            comment="<p>Avis</p>"
            isReadOnly={false}
            onRetry={() => undefined}
            onUpdate={() => undefined}
            rapportId="rapport-1"
            saveStatus="saved"
          />
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
  const input = await screen.findByLabelText("Ajouter une capture d'écran", { selector: 'input' });
  await userEvent.upload(input, new File(['capture'], 'capture.png', { type: 'image/png' }));

  return within(screen.getByRole('region', { name: 'Notifications' }));
}

describe('RapportEditor', () => {
  afterEach(() => vi.restoreAllMocks());

  // the API answers 400 past 5 MB or to another format, 413 past the 50 MB of any upload
  it.each([400, 413])('tells what a screenshot refused with a %i must be', async (status) => {
    vi.spyOn($api.rapports, 'attachScreenshots').mockRejectedValue(failureWith(status));

    const notifications = await attachScreenshot();

    expect(await notifications.findByText("Le fichier n'a pas pu être ajouté")).toBeInTheDocument();
    expect(
      notifications.getByText(
        "Une capture d'écran pèse 5 Mo au plus, au format gif, heic, jpeg, png ou webp.",
      ),
    ).toBeInTheDocument();
  });

  it('tells the rapport got locked, without suggesting to retry', async () => {
    vi.spyOn($api.rapports, 'attachScreenshots').mockRejectedValue(failureWith(403));

    const notifications = await attachScreenshot();

    expect(
      await notifications.findByText(
        "La session a été archivée ou supprimée entre-temps : le rapport n'est plus modifiable.",
      ),
    ).toBeInTheDocument();
  });

  it('suggests to retry when the service is down', async () => {
    vi.spyOn($api.rapports, 'attachScreenshots').mockRejectedValue(failureWith(504));

    const notifications = await attachScreenshot();

    expect(
      await notifications.findByText(
        'Le service est momentanément indisponible. Réessayez et prévenez le support si cela persiste (code 504).',
      ),
    ).toBeInTheDocument();
  });
});
