import Button from '@codegouvfr/react-dsfr/Button';
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { candidatureAppelNameOf } from '../utils/candidature-appel-name.utils';
import { MagistratGradeAndPoste } from '@/features/magistrats/components/MagistratGradeAndPoste';
import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { useUnsavedPanelGuard } from '@/shared/hooks/useLeaveGuard';
import { LoadFailure } from '@/shared/ui/load-failure';
import { hasFocusLeftFor, SidePanel } from '@/shared/ui/side-panel';
import { useToasts } from '@/shared/ui/toast';
import { Tooltip } from '@/shared/ui/tooltip';
import { formatDateOnly } from '@/utils/date-only.util';
import { isNotFound } from '@/utils/http-exception';
import type { FoundCandidatureDto } from '@api/types';
import {
  CandidatureAttachmentRemovedError,
  useCandidatureQuery,
  useDownloadCandidatureAttachmentMutation,
} from '@queries/appels-a-candidatures.queries';

import { CandidatureStatusBadge, UnverifiedMagistratBadge } from './CandidatureBadges';
import { CandidatureAppel } from './CandidatureCells';
import { CandidatureSgCommentSection } from './CandidatureSgCommentSection';

const CANDIDATURE_SIDE_PANEL_ID = 'candidature-side-panel';
const CANDIDATURE_TITLE_ID = 'candidature-side-panel-title';

const openCandidatureButtonIdOf = (candidatureId: string) => `open-candidature-${candidatureId}`;

/** the button that opened the panel hides with its column, and the panel moves: the focus goes back to the candidature shown last */
export function useFocusOpenButtonOnClose(openedId: string | null) {
  const shownId = useRef<string | null>(null);

  useEffect(() => {
    if (openedId) {
      shownId.current = openedId;
      return;
    }
    if (shownId.current && !hasFocusLeftFor(document.getElementById(CANDIDATURE_SIDE_PANEL_ID)))
      document.getElementById(openCandidatureButtonIdOf(shownId.current))?.focus();
    shownId.current = null;
  }, [openedId]);
}

export function OpenCandidatureButton(props: {
  appel?: Pick<FoundCandidatureDto['appel'], 'label' | 'publishedOn'>;
  candidatureId: string;
  magistratName: string;
  onClick: () => void;
}) {
  const { formatMessage } = useIntl();
  const ofMagistrat = formatMessage(
    { defaultMessage: 'Voir la candidature de {name}' },
    { name: props.magistratName },
  );
  const appel = props.appel && candidatureAppelNameOf(props.appel, formatMessage);

  return (
    <Button
      aria-controls={CANDIDATURE_SIDE_PANEL_ID}
      // its text lines up with the header of the column, the padding of the button stays for the hover
      className="-ml-3"
      id={openCandidatureButtonIdOf(props.candidatureId)}
      nativeButtonProps={{
        'aria-label': appel
          ? formatMessage({ defaultMessage: '{ofMagistrat}, {appel}' }, { appel, ofMagistrat })
          : ofMagistrat,
      }}
      onClick={props.onClick}
      priority="tertiary no outline"
      size="small"
    >
      <FormattedMessage defaultMessage="Voir la candidature" />
    </Button>
  );
}

export function CandidatureSidePanel(props: {
  appelId: string;
  candidatureId: string | null;
  navigation?: { onNext: (() => void) | undefined; onPrevious: (() => void) | undefined };
  onClose: () => void;
  /** @warning must stay stable */
  onUnsavedChange?: (isUnsaved: boolean) => void;
  withAppel?: boolean;
}) {
  const { onUnsavedChange } = props;
  const [isUnsaved, setIsUnsaved] = useState(false);
  const changeUnsaved = useCallback(
    (next: boolean) => {
      setIsUnsaved(next);
      onUnsavedChange?.(next);
    },
    [onUnsavedChange],
  );
  useUnsavedPanelGuard(useCallback(() => isUnsaved, [isUnsaved]));

  return (
    <SidePanel
      ariaLabelledBy={CANDIDATURE_TITLE_ID}
      disableClose={isUnsaved}
      header={
        props.navigation && (
          <>
            <Button
              disabled={isUnsaved || !props.navigation.onPrevious}
              iconId="fr-icon-arrow-left-s-line"
              iconPosition="left"
              onClick={props.navigation.onPrevious}
              priority="tertiary no outline"
              size="small"
            >
              <FormattedMessage defaultMessage="Précédent" />
            </Button>
            <Button
              disabled={isUnsaved || !props.navigation.onNext}
              iconId="fr-icon-arrow-right-s-line"
              iconPosition="right"
              onClick={props.navigation.onNext}
              priority="tertiary no outline"
              size="small"
            >
              <FormattedMessage defaultMessage="Suivant" />
            </Button>
          </>
        )
      }
      id={CANDIDATURE_SIDE_PANEL_ID}
      // a click beside the panel closes it too
      onClose={() => {
        if (!isUnsaved) props.onClose();
      }}
      open={!!props.candidatureId}
    >
      {/* keyed so that another candidature starts with its own download and focus state */}
      {props.candidatureId && (
        <CandidatureSidePanelContent
          appelId={props.appelId}
          candidatureId={props.candidatureId}
          key={props.candidatureId}
          onUnsavedChange={changeUnsaved}
          withAppel={props.withAppel}
        />
      )}
    </SidePanel>
  );
}

function CandidatureSidePanelContent(props: {
  appelId: string;
  candidatureId: string;
  onUnsavedChange: (isUnsaved: boolean) => void;
  withAppel?: boolean;
}) {
  const { data, error, isFetching, refetch } = useCandidatureQuery(props);
  useFocusTitleWhenAttachmentRemoved(!!data?.attachment);

  if (!data) {
    // a link kept from a candidature since gone, or from another appel
    if (isNotFound(error))
      return <CandidatureHeading title={<FormattedMessage defaultMessage="Candidature introuvable" />} />;

    return (
      <div className="flex flex-col gap-8">
        <CandidatureHeading title={<FormattedMessage defaultMessage="Candidature" />} />
        {error && (
          <LoadFailure
            isRetrying={isFetching}
            message={<FormattedMessage defaultMessage="La candidature n'a pas pu être chargée" />}
            onRetry={() => void refetch()}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <CandidatureHeading
        badges={
          <>
            <Tooltip focusable label={<CandidatureDates candidature={data} />}>
              <CandidatureStatusBadge status={data.status} />
            </Tooltip>
            <UnverifiedMagistratBadge magistratStatus={data.magistratStatus} />
          </>
        }
        title={data.magistrat.name}
      >
        {(data.magistrat.currentPoste || data.magistrat.grade) && (
          <span className="text-base/6">
            <MagistratGradeAndPoste {...data.magistrat} />
          </span>
        )}
      </CandidatureHeading>

      {props.withAppel && (
        <CandidatureSection title={<FormattedMessage defaultMessage="Appel à candidatures" />}>
          <CandidatureAppel appel={data.appel} />
          {data.targetPoste && (
            <p className="fr-mb-0 leading-6">
              <span className="font-bold">
                <FormattedMessage defaultMessage="Poste visé" /> :
              </span>{' '}
              {data.targetPoste.label}
            </p>
          )}
        </CandidatureSection>
      )}

      <CandidatureSection
        title={<FormattedMessage defaultMessage="Coordonnées saisies sur le site du CSM" />}
      >
        <CandidatureFields
          fields={[
            [<FormattedMessage defaultMessage="Courriel" key="email" />, data.contact.email],
            [<FormattedMessage defaultMessage="Téléphone" key="phone" />, data.contact.phone],
          ]}
        />
      </CandidatureSection>

      <CandidatureSection title={<FormattedMessage defaultMessage="Conjoint" />}>
        {data.spouse ? (
          <CandidatureFields
            fields={[
              [<FormattedMessage defaultMessage="Profession" key="profession" />, data.spouse.profession],
              [<FormattedMessage defaultMessage="Lieu d'exercice" key="workplace" />, data.spouse.workplace],
            ]}
          />
        ) : (
          <NothingDeclared>
            <FormattedMessage defaultMessage="Aucun conjoint déclaré" />
          </NothingDeclared>
        )}
      </CandidatureSection>

      <CandidatureSection title={<FormattedMessage defaultMessage="Magistrats parents ou alliés" />}>
        {data.relatedMagistrats.length > 0 ? (
          <ul className="fr-m-0 fr-p-0 flex list-none flex-col gap-3">
            {data.relatedMagistrats.map((related, index) => (
              <li className="fr-p-0" key={index}>
                <span className="block font-bold">
                  {related.lastName} {related.firstName}
                </span>
                <span className="block text-(--text-mention-grey)">{related.relationship}</span>
              </li>
            ))}
          </ul>
        ) : (
          <NothingDeclared>
            <FormattedMessage defaultMessage="Aucun magistrat parent ou allié déclaré" />
          </NothingDeclared>
        )}
      </CandidatureSection>

      <CandidatureSection title={<FormattedMessage defaultMessage="Profession antérieure" />}>
        {data.priorProfession ? (
          <CandidatureFields
            fields={[
              [
                <FormattedMessage defaultMessage="Profession" key="profession" />,
                data.priorProfession.profession,
              ],
              [
                <FormattedMessage defaultMessage="Lieu d'exercice" key="workplace" />,
                data.priorProfession.workplace,
              ],
              [
                <FormattedMessage defaultMessage="Date de fin" key="endedOn" />,
                formatDateOnly(data.priorProfession.endedOn),
              ],
            ]}
          />
        ) : (
          <NothingDeclared>
            <FormattedMessage defaultMessage="Aucune profession antérieure déclarée" />
          </NothingDeclared>
        )}
      </CandidatureSection>

      <CandidatureSection title={<FormattedMessage defaultMessage="Commentaire du magistrat" />}>
        {data.comment ? (
          <p className="fr-mb-0 leading-6 wrap-break-word whitespace-pre-line">{data.comment}</p>
        ) : (
          <NothingDeclared>
            <FormattedMessage defaultMessage="Aucun commentaire" />
          </NothingDeclared>
        )}
      </CandidatureSection>

      {data.attachment && (
        <CandidatureSection title={<FormattedMessage defaultMessage="Pièce jointe" />}>
          <CandidatureAttachmentButton
            appelId={props.appelId}
            candidatureId={props.candidatureId}
            name={data.attachment.name}
          />
        </CandidatureSection>
      )}

      <CandidatureSgCommentSection
        appelId={props.appelId}
        candidatureId={props.candidatureId}
        onDirtyChange={props.onUnsavedChange}
        sgComment={data.sgComment}
      />
    </div>
  );
}

/** A newer version without attachment removes the button that had the focus: the focus goes to the title rather than falling out of the panel */
function useFocusTitleWhenAttachmentRemoved(hasAttachment: boolean) {
  const hadAttachment = useRef(hasAttachment);

  useEffect(() => {
    if (hadAttachment.current && !hasAttachment && document.activeElement === document.body)
      document.getElementById(CANDIDATURE_TITLE_ID)?.focus();
    hadAttachment.current = hasAttachment;
  }, [hasAttachment]);
}

function CandidatureAttachmentButton(props: { appelId: string; candidatureId: string; name: string }) {
  const download = useDownloadCandidatureAttachmentMutation();
  const notifyFailure = useAttachmentFailureToast();
  const { formatMessage } = useIntl();
  const toasts = useToasts();

  // only a file lost in storage is for the support
  function notifyDownloadFailure(error: unknown) {
    if (!(error instanceof CandidatureAttachmentRemovedError))
      return notifyFailure('download', props.name, error);

    toasts.error({
      description: formatMessage(
        { defaultMessage: '"{name}" ne fait plus partie de sa candidature.' },
        { name: props.name },
      ),
      title: formatMessage({ defaultMessage: 'Le magistrat a retiré sa pièce jointe' }),
    });
  }

  // aria-disabled rather than disabled: a disabled button loses the focus, which then falls out of the panel
  return (
    <Button
      className="self-start aria-disabled:cursor-not-allowed aria-disabled:text-(--text-disabled-grey) aria-disabled:shadow-[inset_0_0_0_1px_var(--border-disabled-grey)]"
      iconId="fr-icon-download-line"
      iconPosition="left"
      nativeButtonProps={download.isPending ? { 'aria-disabled': true } : undefined}
      onClick={() => {
        if (download.isPending) return;
        // the promise rather than the onError of mutate, which TanStack skips once the attachment and its button are gone
        download.mutateAsync(props).catch(notifyDownloadFailure);
      }}
      priority="tertiary"
      size="small"
    >
      {props.name}
    </Button>
  );
}

function CandidatureHeading(props: { badges?: ReactNode; children?: ReactNode; title: ReactNode }) {
  return (
    <div className="-mx-8 -mt-8 flex flex-col gap-3 bg-(--background-alt-blue-france) px-8 py-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="fr-h4 fr-mb-0 text-(--text-title-blue-france)" id={CANDIDATURE_TITLE_ID} tabIndex={-1}>
          {props.title}
        </h2>
        {props.badges}
      </div>
      {props.children}
    </div>
  );
}

function CandidatureDates(props: { candidature: FoundCandidatureDto }) {
  const { formatList, formatMessage } = useIntl();
  const { closedOn, modifiedOn, submittedOn, withdrawnOn } = props.candidature;
  const events = [
    formatMessage({ defaultMessage: 'Candidature déposée le {date}' }, { date: formatDateOnly(submittedOn) }),
    modifiedOn &&
      formatMessage({ defaultMessage: 'modifiée le {date}' }, { date: formatDateOnly(modifiedOn) }),
    withdrawnOn &&
      formatMessage({ defaultMessage: 'retirée le {date}' }, { date: formatDateOnly(withdrawnOn) }),
    closedOn &&
      formatMessage(
        { defaultMessage: 'close le {date} par la nomination du magistrat' },
        { date: formatDateOnly(closedOn) },
      ),
  ].filter((event) => typeof event === 'string');

  return formatList(events, { type: 'conjunction' });
}

function CandidatureSection(props: { children: ReactNode; title: ReactNode }) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h3 className="fr-mb-0 text-xl font-semibold" id={titleId}>
        {props.title}
      </h3>
      {props.children}
    </section>
  );
}

/** typed by the magistrat: shown as is, neither formatted nor turned into links */
function CandidatureFields(props: { fields: [label: ReactNode, value: string][] }) {
  return (
    <dl className="m-0 flex flex-col gap-3 p-0">
      {props.fields.map(([label, value], index) => (
        <div className="leading-6" key={index}>
          <dt className="inline p-0 font-bold">{label} :</dt>{' '}
          <dd className="m-0 inline p-0 break-words whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function NothingDeclared(props: { children: ReactNode }) {
  return <p className="fr-mb-0 text-(--text-mention-grey)">{props.children}</p>;
}
