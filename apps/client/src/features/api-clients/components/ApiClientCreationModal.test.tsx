import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';

import type { ListedApiClientsDto } from '@api/types';

import { ApiClientCreationModal } from './ApiClientCreationModal';

const SCOPES: ListedApiClientsDto['scopes'] = [
  {
    defaultLimitPerMinute: 20,
    id: 'magistrats:identification',
    label: 'Identifier un magistrat par son adresse professionnelle',
    routes: [{ method: 'POST', path: '/api/public/v1/magistrats/identification' }],
    shortLabel: 'Identification',
  },
  {
    defaultLimitPerMinute: 60,
    id: 'applications:write',
    label: 'Envoyer les candidatures déposées sur le site',
    routes: [
      { method: 'PUT', path: '/api/public/v1/applications/{applicationId}' },
      { method: 'PUT', path: '/api/public/v1/attachments/{attachmentId}' },
    ],
    shortLabel: 'Candidatures',
  },
];

const renderModal = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IntlProvider defaultLocale="fr" locale="fr">
        <ApiClientCreationModal onClose={() => {}} open scopes={SCOPES} />
      </IntlProvider>
    </QueryClientProvider>,
  );

describe('ApiClientCreationModal', () => {
  it('tells, on each scope, the limit a new client gets and the routes the scope opens', () => {
    renderModal();

    const identification = screen.getByRole('checkbox', { name: /^Identifier un magistrat/ });
    expect(identification).toHaveAccessibleName(/20 appels par minute par défaut/);
    expect(identification).toHaveAccessibleDescription(/POST \/api\/public\/v1\/magistrats\/identification/);

    const applications = screen.getByRole('checkbox', { name: /^Envoyer les candidatures/ });
    expect(applications).toHaveAccessibleName(/60 appels par minute par défaut/);
    expect(applications).toHaveAccessibleDescription(
      /PUT \/api\/public\/v1\/applications\/\{applicationId\}/,
    );
    expect(applications).toHaveAccessibleDescription(/PUT \/api\/public\/v1\/attachments\/\{attachmentId\}/);
  });

  it('keeps the routes out of the name of a scope, which a screen reader would read on each focus', () => {
    renderModal();

    expect(screen.getByRole('checkbox', { name: /^Identifier un magistrat/ })).not.toHaveAccessibleName(
      /\/api\//,
    );
  });
});
