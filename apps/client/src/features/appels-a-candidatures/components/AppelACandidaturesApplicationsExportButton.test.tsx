import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { saveBlob } from '@/utils/file.utils';
import * as $api from '@api/sdk';
import type { AppelACandidatures } from '@queries/appels-a-candidatures.queries';

import { AppelACandidaturesApplicationsExportButton } from './AppelACandidaturesApplicationsExportButton';

const { errorToast } = vi.hoisted(() => ({ errorToast: vi.fn() }));
vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: errorToast }) }));
vi.mock('@/utils/file.utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/file.utils')>()),
  saveBlob: vi.fn(),
}));

const PUBLISHED = { canListApplications: true, id: 'appel-1' } as AppelACandidatures;

function renderButton(appel: AppelACandidatures) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IntlProvider defaultLocale="fr" locale="fr">
        <AppelACandidaturesApplicationsExportButton appel={appel} />
      </IntlProvider>
    </QueryClientProvider>,
  );
}

describe('AppelACandidaturesApplicationsExportButton', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('offers no export before the appel lists its applications', () => {
    renderButton({ ...PUBLISHED, canListApplications: false });

    expect(screen.queryByRole('button', { name: 'Exporter le fichier Excel' })).not.toBeInTheDocument();
  });

  it('downloads the applications of the appel under the name the server sends', async () => {
    const file = new Blob(['PK']);
    const download = vi.spyOn($api.appelsACandidatures, 'listApplicationsAsExcel').mockResolvedValue({
      data: file,
      response: new Response(null, {
        headers: {
          'content-disposition':
            'attachment; filename="candidatures-aac-general-du-2020-01-06-exporte-le-2026-12-18.xlsx"',
        },
      }),
    } as never);
    renderButton(PUBLISHED);

    await userEvent.click(screen.getByRole('button', { name: 'Exporter le fichier Excel' }));

    expect(download).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ parseAs: 'blob', path: { appelId: 'appel-1' } }),
    );
    expect(saveBlob).toHaveBeenCalledExactlyOnceWith(
      file,
      'candidatures-aac-general-du-2020-01-06-exporte-le-2026-12-18.xlsx',
    );
  });

  it('tells a failed export', async () => {
    vi.spyOn($api.appelsACandidatures, 'listApplicationsAsExcel').mockRejectedValue(new Error('500'));
    renderButton(PUBLISHED);

    await userEvent.click(screen.getByRole('button', { name: 'Exporter le fichier Excel' }));

    await waitFor(() =>
      expect(errorToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "L'export n'a pas pu être téléchargé" }),
      ),
    );
    expect(saveBlob).not.toHaveBeenCalled();
  });
});
