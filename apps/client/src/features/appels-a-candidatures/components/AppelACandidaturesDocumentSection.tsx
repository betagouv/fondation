import Button from '@codegouvfr/react-dsfr/Button';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, useNavigate } from 'react-router';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { IconButton } from '@/shared/ui/icon-button';
import { IconLink } from '@/shared/ui/icon-link';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { useToasts } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { whoWrote } from '@/utils/user.utils';
import { ValidationError } from '@/utils/validation-error';
import type { FoundAppelACandidaturesDto } from '@api/types';
import {
  type AppelACandidatures,
  useAppelACandidaturesDocumentQuery,
  useDeleteAppelACandidaturesDocumentMutation,
} from '@queries/appels-a-candidatures.queries';
import { useUser } from '@queries/auth.queries';

import { AppelACandidaturesDocumentModal } from './AppelACandidaturesDocumentModal';
import { AppelACandidaturesDocumentStatusBadge } from './AppelACandidaturesDocumentStatusBadge';

type Appel = Pick<
  AppelACandidatures,
  | 'canGenerateDocument'
  | 'deadline'
  | 'document'
  | 'id'
  | 'publicationRefusal'
  | 'publishedOn'
  | 'guidelinesAdaptationCheckRequired'
  | 'targetPositions'
>;

type Change = { at: string; by: { id: string; name: string } | null };

/** a person since gone keeps only the date */
function DocumentTrace(props: { change: Change; gesture: 'GENERATED' | 'UPDATED' | 'VALIDATED' }) {
  const dateAndTime = useDateAndTime();
  const { user } = useUser();
  const { at, by } = props.change;
  return (
    <span className="text-xs text-(--text-mention-grey)">
      <FormattedMessage
        defaultMessage="{gesture, select, GENERATED {Créé} VALIDATED {Validé} other {Modifié}} le {date} à {time}{who, select, self { par vous} someone { par {name}} other {}}"
        values={{
          ...dateAndTime(at),
          gesture: props.gesture,
          name: by?.name,
          who: whoWrote({ currentUserId: user?.id, writer: by }),
        }}
      />
    </span>
  );
}

function AppelACandidaturesDocumentRow(props: {
  appelId: string;
  name: string;
  onDeleted: () => void;
  publicationRefusal: string | null;
  signedVersionOutdated: boolean;
  status: NonNullable<Appel['document']>['status'];
}) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const document = useAppelACandidaturesDocumentQuery(props.appelId);
  const remove = useDeleteAppelACandidaturesDocumentMutation(props.appelId);
  const pdfUrl = document.data?.pdfUrl;

  const confirmDeletion = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <p className="fr-mb-0">
          <FormattedMessage defaultMessage="Le document sera définitivement supprimé" />
        </p>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Supprimer' }) },
      title: formatMessage({ defaultMessage: 'Supprimer le document ?' }),
    });
    if (!isConfirmed) return;

    remove.mutate(undefined, {
      onError: (error) =>
        toasts.error({
          description:
            ValidationError.messageOf(error) ??
            formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
          title: formatMessage({ defaultMessage: "Le document n'a pas été supprimé" }),
        }),
      onSuccess: () => {
        toasts.success({ title: formatMessage({ defaultMessage: 'Le document a été supprimé' }) });
        props.onDeleted();
      },
    });
  };

  const trace = document.data?.trace;
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          className="fr-btn--align-on-content truncate text-left"
          disabled={!pdfUrl}
          onClick={() => pdfUrl && window.open(pdfUrl, '_blank', 'noopener')}
          priority="tertiary no outline"
          size="small"
        >
          {props.name}
        </Button>
        <AppelACandidaturesDocumentStatusBadge status={props.status} />
        <div className="flex shrink-0 items-center gap-1">
          <IconLink
            iconId={document.data?.canEdit === false ? ACTION_ICONS.details : ACTION_ICONS.edit}
            label={
              document.data?.canEdit === false
                ? formatMessage({ defaultMessage: 'Voir {name}' }, { name: props.name })
                : formatMessage({ defaultMessage: 'Modifier {name}' }, { name: props.name })
            }
            small
            state={FROM_PARENT}
            to={generatePath(ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DOCUMENT, { appelId: props.appelId })}
          />
          {document.data?.canDelete && (
            <IconButton
              disabled={remove.isPending}
              iconId={ACTION_ICONS.delete}
              label={formatMessage({ defaultMessage: 'Supprimer {name}' }, { name: props.name })}
              onClick={() => void confirmDeletion()}
              small
            />
          )}
        </div>
      </div>
      {document.isError && !document.data ? (
        <p className="fr-error-text fr-mt-0 text-xs" role="alert">
          <FormattedMessage defaultMessage="Le document n'a pas pu être chargé" />
        </p>
      ) : (
        <>
          {trace?.generated && <DocumentTrace change={trace.generated} gesture="GENERATED" />}
          {trace?.validated && <DocumentTrace change={trace.validated} gesture="VALIDATED" />}
          {!trace?.validated && trace?.updated && <DocumentTrace change={trace.updated} gesture="UPDATED" />}
        </>
      )}
      <DocumentWarnings
        publicationRefusal={props.publicationRefusal}
        signedVersionOutdated={props.signedVersionOutdated}
      />
    </div>
  );
}

function DocumentWarnings(props: { publicationRefusal: string | null; signedVersionOutdated: boolean }) {
  return (
    <>
      {props.signedVersionOutdated && (
        <DocumentWarning>
          <FormattedMessage defaultMessage="La version signée en ligne sur le site du CSM ne correspond plus à l'appel. Elle y reste jusqu'à l'ajout de la nouvelle version signée" />
        </DocumentWarning>
      )}
      {props.publicationRefusal && <DocumentWarning>{props.publicationRefusal}</DocumentWarning>}
    </>
  );
}

function DocumentWarning(props: { children: ReactNode }) {
  return (
    <p className="fr-m-0 text-sm text-(--text-default-warning)">
      <span aria-hidden className="fr-icon-warning-line fr-icon--sm fr-mr-1w" />
      {props.children}
    </p>
  );
}

/** the appel was signed without a generated document: its signed version lives among the attachments */
function AppelACandidaturesSignedOnlyRow(props: {
  publicationRefusal: string | null;
  signedVersionOutdated: boolean;
  status: NonNullable<Appel['document']>['status'];
}) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <p className="fr-mb-0 text-sm">
          <FormattedMessage defaultMessage="Version signée ajoutée aux pièces jointes" />
        </p>
        <AppelACandidaturesDocumentStatusBadge status={props.status} />
      </div>
      <DocumentWarnings
        publicationRefusal={props.publicationRefusal}
        signedVersionOutdated={props.signedVersionOutdated}
      />
    </div>
  );
}

export function AppelACandidaturesDocumentSection(props: {
  appel: Appel;
  name: string;
  signatories: FoundAppelACandidaturesDto['signatories'];
}) {
  const { appel } = props;
  const navigate = useNavigate();
  // the modal outlives the closing to fade out with its content
  const [generating, setGenerating] = useState<{ open: boolean } | null>(null);
  // the focus goes to the generation, or to why a past appel offers none, once the trash pressed goes away
  const generateRef = useRef<HTMLButtonElement>(null);
  const unavailableRef = useRef<HTMLParagraphElement>(null);
  const [focusesAfterDeletion, setFocusesAfterDeletion] = useState(false);

  useEffect(() => {
    const target = generateRef.current ?? unavailableRef.current;
    if (!focusesAfterDeletion || !target) return;
    target.focus();
    setFocusesAfterDeletion(false);
  }, [appel.document, focusesAfterDeletion]);

  if (appel.document && !appel.document.isGenerated)
    return (
      <AppelACandidaturesSignedOnlyRow
        publicationRefusal={appel.publicationRefusal}
        signedVersionOutdated={appel.document.signedVersionOutdated}
        status={appel.document.status}
      />
    );

  if (appel.document)
    return (
      <AppelACandidaturesDocumentRow
        appelId={appel.id}
        name={props.name}
        onDeleted={() => setFocusesAfterDeletion(true)}
        publicationRefusal={appel.publicationRefusal}
        signedVersionOutdated={appel.document.signedVersionOutdated}
        status={appel.document.status}
      />
    );

  if (!appel.canGenerateDocument)
    return (
      <p className="fr-mb-0 text-sm text-(--text-mention-grey)" ref={unavailableRef} tabIndex={-1}>
        <FormattedMessage defaultMessage="Le document ne peut plus être généré car l'appel est publié ou sa date limite est passée" />
      </p>
    );

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
        <FormattedMessage defaultMessage="Aucun document généré" />
      </p>
      <Button
        className="min-h-9! py-1.5!"
        onClick={() => setGenerating({ open: true })}
        priority="primary"
        ref={generateRef}
        size="small"
      >
        <FormattedMessage defaultMessage="Générer le document" />
      </Button>
      {generating && (
        <AppelACandidaturesDocumentModal
          appel={appel}
          document={null}
          onClose={() => setGenerating({ open: false })}
          onClosed={() => setGenerating(null)}
          onSaved={() =>
            void navigate(
              generatePath(ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DOCUMENT, { appelId: appel.id }),
              { state: FROM_PARENT },
            )
          }
          open={generating.open}
          signatories={props.signatories}
        />
      )}
    </div>
  );
}
