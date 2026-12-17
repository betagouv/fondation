import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';
import type { ListedCallForApplicationsAttachmentsDto } from '@api/types';

import { AddCallForApplicationsAttachmentsModal } from './AddCallForApplicationsAttachmentsModal';

const SIGNED = {
  additionRefusal: null,
  multiple: false,
  pdfOnly: true,
  replaces: null,
  type: { id: 'SIGNED_DOCUMENT', label: 'Appel à candidatures validé Pdt' },
} as const;
const ANNEX = {
  additionRefusal: null,
  multiple: true,
  pdfOnly: true,
  replaces: null,
  type: { id: 'TEMPLATE_ANNEX', label: 'Annexe trame AàC' },
} as const;

function renderModal(types: ListedCallForApplicationsAttachmentsDto['types'] = [SIGNED, ANNEX]) {
  const onClose = vi.fn();
  const view = render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <AddCallForApplicationsAttachmentsModal
          callId="call-1"
          onClose={onClose}
          onClosed={vi.fn()}
          open
          types={types}
        />
      </QueryClientProvider>
    </IntlProvider>,
  );
  const fileInput = () => view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { fileInput, onClose };
}

const typeSelect = () => screen.getByRole('combobox', { hidden: true });
const addButton = () => screen.getByRole('button', { hidden: true, name: 'Ajouter' });

describe('AddCallForApplicationsAttachmentsModal', () => {
  afterEach(() => vi.restoreAllMocks());

  it('adds the files chosen with their type then closes', async () => {
    const add = vi
      .spyOn($api.callsForApplications, 'addCallForApplicationsAttachments')
      .mockResolvedValue({} as never);
    const { fileInput, onClose } = renderModal();
    const user = userEvent.setup();
    const files = [
      new File(['a'], 'Fiche conseiller.pdf', { type: 'application/pdf' }),
      new File(['b'], 'Fiche auditeur.pdf', { type: 'application/pdf' }),
    ];

    await user.selectOptions(typeSelect(), 'TEMPLATE_ANNEX');
    await user.upload(fileInput(), files);
    await user.click(addButton());

    const [{ body, path }] = add.mock.calls[0]!;
    expect({ files: body.files, form: await (body.form as unknown as Blob).text(), path }).toEqual({
      files,
      form: JSON.stringify({ replacedFileId: null, type: 'TEMPLATE_ANNEX' }),
      path: { callId: 'call-1' },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('takes a single file for a type that takes one', async () => {
    const { fileInput } = renderModal();
    const user = userEvent.setup();

    await user.selectOptions(typeSelect(), 'TEMPLATE_ANNEX');
    expect(fileInput()).toHaveAttribute('multiple');
    await user.selectOptions(typeSelect(), 'SIGNED_DOCUMENT');

    expect(fileInput()).not.toHaveAttribute('multiple');
  });

  it('takes only a pdf for a type that takes only one', async () => {
    const { fileInput } = renderModal();
    const user = userEvent.setup();

    await user.selectOptions(typeSelect(), 'SIGNED_DOCUMENT');

    expect(fileInput()).toHaveAttribute('accept', 'application/pdf');
    expect(screen.getByText('Format supporté : pdf')).toBeInTheDocument();
  });

  it('names the signed version it replaces as the user was warned of it', async () => {
    const add = vi
      .spyOn($api.callsForApplications, 'addCallForApplicationsAttachments')
      .mockResolvedValue({ data: undefined } as never);
    const { fileInput } = renderModal([{ ...SIGNED, replaces: { id: 'signed', name: 'Appel signé.pdf' } }]);
    const user = userEvent.setup();

    await user.selectOptions(typeSelect(), 'SIGNED_DOCUMENT');
    await user.upload(fileInput(), new File(['a'], 'Appel signé corrigé.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByRole('button', { hidden: true, name: 'Remplacer' }));

    const [{ body }] = add.mock.calls[0]!;
    expect(await (body.form as unknown as Blob).text()).toBe(
      JSON.stringify({ replacedFileId: 'signed', type: 'SIGNED_DOCUMENT' }),
    );
  });

  it('warns that the new file replaces the previous one', async () => {
    renderModal([{ ...SIGNED, replaces: { id: 'signed', name: 'Appel signé.pdf' } }, ANNEX]);
    const user = userEvent.setup();

    await user.selectOptions(typeSelect(), 'SIGNED_DOCUMENT');

    expect(screen.getByText('Elle remplacera "Appel signé.pdf", qui sera supprimée')).toBeInTheDocument();
    expect(screen.getByRole('button', { hidden: true, name: 'Remplacer' })).toBeInTheDocument();
    await user.selectOptions(typeSelect(), 'TEMPLATE_ANNEX');
    expect(screen.queryByText(/Elle remplacera/)).not.toBeInTheDocument();
    expect(addButton()).toBeInTheDocument();
  });

  it('tells why the signed version cannot be added yet and takes no file', async () => {
    const refusal = "Renseignez la date de publication et la date limite avant d'ajouter la version signée";
    const { fileInput } = renderModal([{ ...SIGNED, additionRefusal: refusal }, ANNEX]);
    const user = userEvent.setup();

    await user.selectOptions(typeSelect(), 'SIGNED_DOCUMENT');

    expect(screen.getByText(refusal).closest('[role="status"]')).toBeInTheDocument();
    expect(fileInput()).toBeDisabled();
    expect(addButton()).toBeDisabled();
  });

  it('tells a failed addition until another file is chosen', async () => {
    vi.spyOn($api.callsForApplications, 'addCallForApplicationsAttachments').mockRejectedValue(
      new Error('down'),
    );
    const { fileInput } = renderModal();
    const user = userEvent.setup();

    await user.selectOptions(typeSelect(), 'TEMPLATE_ANNEX');
    await user.upload(fileInput(), new File(['a'], 'Fiche.pdf', { type: 'application/pdf' }));
    await user.click(addButton());
    expect(
      await screen.findByText(
        "La pièce jointe n'a pas été ajoutée. Réessayez et prévenez le support si cela persiste",
      ),
    ).toBeInTheDocument();
    await user.upload(fileInput(), new File(['b'], 'Autre fiche.pdf', { type: 'application/pdf' }));

    expect(
      screen.queryByText(
        "La pièce jointe n'a pas été ajoutée. Réessayez et prévenez le support si cela persiste",
      ),
    ).not.toBeInTheDocument();
  });
});
