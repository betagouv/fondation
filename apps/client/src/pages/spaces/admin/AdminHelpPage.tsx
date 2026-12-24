import Button from '@codegouvfr/react-dsfr/Button';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';

import { HelpPageContent } from '@/features/help/components/HelpPageContent';
import { HelpPageEditor } from '@/features/help/components/HelpPageEditor';
import { HelpPageUpdate } from '@/features/help/components/HelpPageUpdate';
import { PinnedHeader } from '@/shared/components/pinned-header';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { useUnsavedChangesGuard } from '@/shared/hooks/useUnsavedChangesGuard';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { useToasts } from '@/shared/ui/toast';
import {
  helpKeys,
  helpMutationKeys,
  type HelpPageEnum,
  useHelpPageQuery,
  useWriteHelpPageContentMutation,
} from '@queries/help.queries';

const TITLE_ID = 'admin-help-title';

const HELP_TABS: readonly { label: { defaultMessage: string }; page: HelpPageEnum }[] = [
  { label: defineMessage({ defaultMessage: 'Secrétariat général' }), page: 'SECRETARIAT_GENERAL' },
  { label: defineMessage({ defaultMessage: 'Membres' }), page: 'MEMBRE' },
];

export function AdminHelpPage() {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const queryClient = useQueryClient();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const [page, setPage] = useState<HelpPageEnum>('SECRETARIAT_GENERAL');
  const [draft, setDraftState] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  // remounting the editor is how a draft is thrown away
  const [editorKey, setEditorKey] = useState(0);

  const { data } = useHelpPageQuery({ page });
  const { isPending: isSaving, mutateAsync: writeContent } = useWriteHelpPageContentMutation();

  // the guard calls the save of the moment it fires, while the save is built after the guard
  const saveRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const { setDirty } = useUnsavedChangesGuard({ onSave: useCallback(() => saveRef.current(), []) });
  // what the editor holds at the end of a request, which may differ from what the request sent
  const draftRef = useRef<string | null>(null);
  const setDraft = useCallback(
    (next: string | null) => {
      draftRef.current = next;
      setDraftState(next);
      setDirty(next !== null);
    },
    [setDirty],
  );

  const discard = useCallback(() => {
    setDraft(null);
    setEditorKey((key) => key + 1);
  }, [setDraft]);

  const write = useCallback(
    async (content: string) => {
      let removedMediaCount: number;
      try {
        ({ removedMediaCount } = await writeContent({ content, page }));
      } catch (error) {
        toasts.error({ title: formatMessage({ defaultMessage: "La page n'a pas pu être enregistrée" }) });
        throw error;
      }
      toasts.success({ title: formatMessage({ defaultMessage: 'Page enregistrée' }) });
      // a file whose upload ended during the request is still to save
      const isUnchanged = draftRef.current === content;
      if (isUnchanged) setDraft(null);
      if (removedMediaCount === 0) return;

      toasts.error({
        description: formatMessage(
          {
            defaultMessage:
              '{count, plural, one {Ajoutez-la} other {Ajoutez-les}} en collant ou en glissant le fichier lui-même.',
          },
          { count: removedMediaCount },
        ),
        title: formatMessage(
          {
            defaultMessage:
              "{count, plural, one {Une image ou une vidéo ne vient pas du centre d'aide et a été retirée} other {# images ou vidéos ne viennent pas du centre d'aide et ont été retirées}}",
          },
          { count: removedMediaCount },
        ),
      });
      // a page that could not be read again is still the former one; a file on its way would lose its place
      const isReread = !queryClient.getQueryState(helpKeys.detailHelpPage({ page }))?.isInvalidated;
      const isUploading = queryClient.isMutating({ mutationKey: helpMutationKeys.includeFiles() }) > 0;
      if (isUnchanged && isReread && !isUploading) discard();

      // the guard holds the departure on an error: leaving could reload the application, and the toast with it
      throw new Error('Images or videos were removed from the saved help page');
    },
    [discard, formatMessage, page, queryClient, setDraft, toasts, writeContent],
  );

  const lastWrite = useRef<Promise<void>>(undefined);
  const save = useCallback(async () => {
    // a departure asked during a save takes its outcome, even once the save is over
    if (isSaving || draft === null) await lastWrite.current;
    if (draftRef.current === null) return;

    lastWrite.current = write(draftRef.current);
    await lastWrite.current;
  }, [draft, isSaving, write]);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  // a draft belongs to its page: the other one opens once it is saved or thrown away
  const onTabChange = async (next: HelpPageEnum) => {
    if (draft !== null) {
      const { isConfirmed } = await waitForConfirmation({
        content: formatMessage({
          defaultMessage: "Vos modifications n'ont pas été enregistrées. Voulez-vous les abandonner ?",
        }),
        i18n: {
          cancel: formatMessage({ defaultMessage: 'Rester sur la page' }),
          confirm: formatMessage({ defaultMessage: 'Abandonner' }),
        },
        title: formatMessage({ defaultMessage: 'Modifications non enregistrées' }),
      });
      if (!isConfirmed) return;
      discard();
    }
    setPage(next);
  };

  return (
    <div className="fr-container fr-pt-8v fr-pb-16v">
      <Breadcrumb
        ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane pour l'Administration" })}
        breadcrumb={{
          currentPageLabel: formatMessage({ defaultMessage: "Rédiger le centre d'aide" }),
          segments: breadcrumbRoot,
        }}
        id="administration-breadcrumb"
      />

      <PinnedHeader
        bar={(isPinned) => (
          <div className={clsx('flex flex-col gap-y-6', { 'fr-container': isPinned })}>
            <h1 className="fr-h3 fr-mb-0" id={TITLE_ID}>
              <FormattedMessage defaultMessage="Rédiger le centre d'aide" />
            </h1>
            <div className="flex flex-wrap items-center gap-4">
              <p className="fr-mb-0 max-w-3xl leading-7 text-(--text-mention-grey)" data-collapse-natural>
                <FormattedMessage defaultMessage="Une page par espace, lue depuis le bouton Centre d'aide de l'en-tête. Les modifications sont visibles dès leur enregistrement." />
              </p>
              {!isPreviewing && (
                <div className="ml-auto flex flex-wrap items-center gap-4">
                  <Button disabled={draft === null || isSaving} onClick={discard} priority="secondary">
                    <FormattedMessage defaultMessage="Abandonner" />
                  </Button>
                  <Button disabled={draft === null || isSaving} onClick={() => void save().catch(() => {})}>
                    <FormattedMessage defaultMessage="Enregistrer" />
                  </Button>
                </div>
              )}
            </div>
            {/* the tabs of the DSFR carry their panel along: here the panel stays with the page while the tabs pin */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-(--border-default-grey)">
              <ul className="fr-tabs__list fr-p-0 order-first! my-0! w-auto!" inert={isSaving} role="tablist">
                {HELP_TABS.map((tab) => (
                  <li key={tab.page} role="presentation">
                    <button
                      aria-selected={page === tab.page}
                      className="fr-tabs__tab"
                      onClick={() => void onTabChange(tab.page)}
                      role="tab"
                      type="button"
                    >
                      {formatMessage(tab.label)}
                    </button>
                  </li>
                ))}
              </ul>
              {data && <HelpPageUpdate className="fr-pb-2v" helpPage={data} />}
            </div>
          </div>
        )}
        // no strip between the tabs and their panel: the frame of the panel starts at the line of the tabs
        contentClassName="flex flex-col [--fondation-table-header-top:calc(var(--fondation-banner-height)+var(--fondation-pinned-bar-height))]"
        gapClassName="h-0!"
        pinnedBarClassName="fr-pt-4v"
      >
        <div
          aria-labelledby={TITLE_ID}
          className="border-x border-b border-(--border-default-grey)"
          // the end of a save may remount the editor: what is typed meanwhile would be lost
          inert={isSaving}
          role="tabpanel"
        >
          {data && (
            <>
              {/* the editor stays mounted, out of sight, to keep its state */}
              {isPreviewing && (
                <>
                  <div className="fr-px-3v fr-py-2v flex justify-end pt-3.5!">
                    <Button
                      iconId="fr-icon-edit-line"
                      onClick={() => setIsPreviewing(false)}
                      priority="tertiary no outline"
                      size="small"
                    >
                      <FormattedMessage defaultMessage="Retour à l'édition" />
                    </Button>
                  </div>
                  <div className="fr-px-6v fr-pb-6v">
                    <HelpPageContent content={draft ?? data.content} />
                  </div>
                </>
              )}
              <div hidden={isPreviewing}>
                <HelpPageEditor
                  ariaLabelledby={TITLE_ID}
                  content={data.content}
                  key={`${page}-${editorKey}`}
                  onDraftChange={setDraft}
                  onPreview={() => setIsPreviewing(true)}
                  page={page}
                />
              </div>
            </>
          )}
        </div>
      </PinnedHeader>
    </div>
  );
}
