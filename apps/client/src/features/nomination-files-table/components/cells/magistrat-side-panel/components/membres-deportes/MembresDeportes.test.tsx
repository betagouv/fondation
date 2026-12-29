import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { NominationFilesTableProvider } from '@/features/nomination-files-table/context/NominationFilesTableProvider';
import { FormationEnum } from '@/shared/enums/formation.enum';
import { makeSessionNominationFile } from '@/test-utils/factories/session-nomination-file.factory';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';
import * as $api from '@api/sdk';
import type { UpdatedMembresDeportesDto } from '@api/types';
import { membreKeys } from '@queries/membres.queries';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

import { MembresDeportes } from './MembresDeportes';

const SESSION_ID = 'session-1';
const PRESIDENT = { firstName: 'Zoé', id: 'president', lastName: 'Zola' };
const MEMBRE = { firstName: 'Jean', id: 'membre', lastName: 'Albert' };

function renderMembresDeportes(
  membresDeportes: UpdatedMembresDeportesDto['membresDeportes'],
  file: Partial<Pick<SessionNominationFile, 'canUpdate' | 'nonDeportableMembres'>> = {},
) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  client.setQueryData(
    membreKeys.listMembres({
      formations: ['COMMUN', FormationEnum.SIEGE],
      pagination: { pageIndex: 0, pageSize: 100 },
    }),
    {
      items: [MEMBRE, PRESIDENT].map((membre) => ({
        ...membre,
        excludedJuridictions: [],
        status: 'ACTIVE',
      })),
    },
  );

  const panel = (membres: UpdatedMembresDeportesDto['membresDeportes']) => (
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <NominationFilesTableProvider
          canManage
          formation={FormationEnum.SIEGE}
          outcomes={makeSessionOutcomes(FormationEnum.SIEGE)}
          sessionId={SESSION_ID}
        >
          <MembresDeportes
            membresDeportes={membres}
            nominationFile={makeSessionNominationFile({
              canUpdate: true,
              nonDeportableMembres: [],
              ...file,
              membresDeportes: membres,
            })}
          />
        </NominationFilesTableProvider>
      </QueryClientProvider>
    </IntlProvider>
  );
  const result = render(panel(membresDeportes));

  return {
    ...result,
    rerender: (membres: UpdatedMembresDeportesDto['membresDeportes']) => result.rerender(panel(membres)),
  };
}

function mockDeport(membresDeportes: UpdatedMembresDeportesDto['membresDeportes']) {
  return vi
    .spyOn($api.sessions, 'updateMembresDeportes')
    .mockResolvedValue({ data: { membresDeportes } } as Awaited<
      ReturnType<typeof $api.sessions.updateMembresDeportes>
    >);
}

const field = () => screen.getByRole('combobox', { name: /Ajouter un membre qui se déporte/ });

describe('MembresDeportes', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the membres déportés in the order the API serves them', async () => {
    const { container } = renderMembresDeportes([PRESIDENT, MEMBRE]);

    const removals = screen.getAllByRole('button', { name: /^Retirer le déport/ });
    expect(removals.map((button) => button.textContent)).toEqual(['Zoé ZOLA', 'Jean ALBERT']);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('saves every membre déporté when one more is added', async () => {
    const updateDeports = mockDeport([PRESIDENT, MEMBRE]);
    const user = userEvent.setup();
    renderMembresDeportes([PRESIDENT]);

    await user.selectOptions(field(), 'Jean ALBERT');

    await waitFor(() => expect(updateDeports).toHaveBeenCalledTimes(1));
    expect(updateDeports).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { membreIds: [PRESIDENT.id, MEMBRE.id] },
        path: { nominationFileId: 'nomination-file', sessionId: SESSION_ID },
      }),
    );
  });

  it('greys out a rapporteur of the file and tells why', () => {
    renderMembresDeportes([], { nonDeportableMembres: [{ id: MEMBRE.id, reason: 'RAPPORTEUR' }] });

    expect(screen.getByRole('option', { name: 'Jean ALBERT (rapporteur)' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Zoé ZOLA' })).toBeEnabled();
    expect(field()).toHaveAccessibleName(
      /Un rapporteur ne peut pas se déporter : retirez-le d'abord de l'affectation, puis publiez-la s'il est rapporteur dans la version publiée\.$/,
    );
  });

  it('keeps the membres déportés another action saved while the panel was open', async () => {
    const updateDeports = mockDeport([PRESIDENT, MEMBRE]);
    const user = userEvent.setup();
    const { rerender } = renderMembresDeportes([]);
    rerender([PRESIDENT]);

    await user.selectOptions(field(), 'Jean ALBERT');

    await waitFor(() =>
      expect(updateDeports).toHaveBeenCalledWith(
        expect.objectContaining({ body: { membreIds: [PRESIDENT.id, MEMBRE.id] } }),
      ),
    );
  });

  it('withdraws a membre déporté', async () => {
    const updateDeports = mockDeport([]);
    const user = userEvent.setup();
    renderMembresDeportes([MEMBRE]);

    await user.click(screen.getByRole('button', { name: 'Retirer le déport de Jean ALBERT' }));

    await waitFor(() =>
      expect(updateDeports).toHaveBeenCalledWith(expect.objectContaining({ body: { membreIds: [] } })),
    );
  });

  it('no longer changes the membres déportés once the API locks them', () => {
    renderMembresDeportes([MEMBRE], { canUpdate: false });

    expect(screen.getByRole('button', { name: 'Retirer le déport de Jean ALBERT' })).toBeDisabled();
    expect(field()).toBeDisabled();
  });
});
