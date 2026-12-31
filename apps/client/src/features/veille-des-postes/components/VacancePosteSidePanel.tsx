import Alert from '@codegouvfr/react-dsfr/Alert';
import Button from '@codegouvfr/react-dsfr/Button';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { useUnsavedPanelGuard } from '@/shared/hooks/useLeaveGuard';
import { SidePanel } from '@/shared/ui/side-panel';
import { Tooltip } from '@/shared/ui/tooltip';
import { formatDateOnly, type PlainDateOnly } from '@/utils/date-only.util';
import { HttpException } from '@/utils/http-exception';
import { whoWrote } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';
import {
  type CommentedPoste,
  type DetailedPosteStatus,
  type MagistratAlert,
  usePosteCommentQuery,
  useVacancePosteQuery,
} from '@queries/veille-des-postes.queries';

import { PosteCommentSection } from './PosteCommentSection';
import { PosteStatusBadge, VacanceReasonBadge } from './PosteStatusCell';
import { RetryableLoadFailure } from './RetryableLoadFailure';
import { VacancePosteForm } from './VacancePosteForm';
import { WithdrawVacancePosteButton } from './WithdrawVacancePosteButton';

export const VACANCE_POSTE_SIDE_PANEL_ID = 'vacance-poste-side-panel';

export type EditedPoste = {
  alerts: MagistratAlert[];
  commented: CommentedPoste;
  id: string;
  installationDate: PlainDateOnly | null;
  status: DetailedPosteStatus;
} & (
  | {
      juridictionLabel: string | null;
      /** the title tells the poste and its juridiction in a sentence: "Présidente du tribunal judiciaire de Grasse" */
      magistrat: { id: string; name: string; title: string };
    }
  | { juridictionLabel: string; magistrat: null }
);

export function VacancePosteSidePanel(props: {
  edited: EditedPoste | null;
  /** the form tells what it lacks to be saved: the panel neither closes nor moves */
  isLeaveBlocked: boolean;
  onClose: () => void;
  onLeaveBlockedChange: (blocked: boolean) => void;
  /** undefined on the last row loaded */
  onNext: (() => void) | undefined;
  /** undefined on the first row */
  onPrevious: (() => void) | undefined;
}) {
  const { isLeaveBlocked } = props;
  const { canEdit } = useVeilleDesPostesSpace();
  useUnsavedPanelGuard(useCallback(() => isLeaveBlocked, [isLeaveBlocked]));

  return (
    <SidePanel
      ariaLabelledBy="vacance-poste-title"
      disableClose={props.isLeaveBlocked}
      // the neighbours often have nothing more to tell a membre than their row
      header={
        canEdit && (
          <>
            <Button
              disabled={props.isLeaveBlocked || !props.onPrevious}
              iconId="fr-icon-arrow-left-s-line"
              iconPosition="left"
              onClick={props.onPrevious}
              priority="tertiary no outline"
              size="small"
            >
              <FormattedMessage defaultMessage="Précédent" />
            </Button>
            <Button
              disabled={props.isLeaveBlocked || !props.onNext}
              iconId="fr-icon-arrow-right-s-line"
              iconPosition="right"
              onClick={props.onNext}
              priority="tertiary no outline"
              size="small"
            >
              <FormattedMessage defaultMessage="Suivant" />
            </Button>
          </>
        )
      }
      id={VACANCE_POSTE_SIDE_PANEL_ID}
      onClose={props.onClose}
      open={!!props.edited}
    >
      {props.edited &&
        (props.edited.magistrat ? (
          <VacancePosteContent
            edited={props.edited}
            magistrat={props.edited.magistrat}
            onLeaveBlockedChange={props.onLeaveBlockedChange}
          />
        ) : (
          <VacantJuridictionContent
            edited={props.edited}
            juridictionLabel={props.edited.juridictionLabel}
            onLeaveBlockedChange={props.onLeaveBlockedChange}
          />
        ))}
    </SidePanel>
  );
}

function VacantJuridictionContent({
  edited,
  juridictionLabel,
  onLeaveBlockedChange,
}: {
  edited: EditedPoste;
  juridictionLabel: string;
  onLeaveBlockedChange: (isLeaveBlocked: boolean) => void;
}) {
  const { error } = usePosteCommentQuery(edited.commented);
  // the juridiction left the veille des postes since the table loaded
  const isGone = error instanceof HttpException && error.statusCode === 404;

  return (
    <div className="flex flex-col gap-8">
      <PosteHeading name={juridictionLabel} />
      <section className="flex flex-col gap-4">
        <h3 className="fr-mb-0 text-lg font-semibold text-(--text-label-grey)">
          <FormattedMessage defaultMessage="Statut du poste" />
        </h3>
        <div className="flex flex-col items-start gap-2">
          <PosteStatusBadge status={edited.status} />
        </div>
      </section>
      {isGone && (
        <Alert
          description={<FormattedMessage defaultMessage="Rechargez la page pour mettre le tableau à jour" />}
          severity="info"
          small
          title={<FormattedMessage defaultMessage="Cette juridiction n'est plus suivie" />}
        />
      )}
      <PosteCommentSection key={edited.id} onDirtyChange={onLeaveBlockedChange} poste={edited.commented} />
    </div>
  );
}

function PosteHeading(props: { name: string; title?: ReactNode }) {
  return (
    <div className="-mx-8 -mt-8 flex flex-col gap-2 bg-(--background-alt-blue-france) px-8 py-6">
      <div className="flex flex-col gap-2">
        <h2 className="fr-h4 fr-mb-0 text-(--text-title-blue-france)" id="vacance-poste-title">
          {props.name}
        </h2>
        {props.title && <p className="fr-mb-0">{props.title}</p>}
      </div>
    </div>
  );
}

function VacancePosteContent({
  edited,
  magistrat,
  onLeaveBlockedChange,
}: {
  edited: EditedPoste;
  magistrat: NonNullable<EditedPoste['magistrat']>;
  onLeaveBlockedChange: (isLeaveBlocked: boolean) => void;
}) {
  const { formatMessage } = useIntl();
  const dateAndTime = useDateAndTime();
  const { user } = useUser();
  const { canEdit } = useVeilleDesPostesSpace();
  const { data, error, isFetching, refetch } = useVacancePosteQuery(magistrat.id);

  const [isFormIncomplete, setFormIncomplete] = useState(false);
  const [isCommentDirty, setCommentDirty] = useState(false);
  const isLeaveBlocked = isFormIncomplete || isCommentDirty;

  useEffect(() => {
    onLeaveBlockedChange(isLeaveBlocked);

    return () => onLeaveBlockedChange(false);
  }, [isLeaveBlocked, onLeaveBlockedChange]);

  // the form keeps what was typed across the saves: a vacance gone (withdrawn here or elsewhere) starts it
  // over. Read from the data: the button that withdrew it may be gone before its own callback
  const [resets, setResets] = useState(0);
  const [hadVacance, setHadVacance] = useState(!!data?.vacance);

  if (data && hadVacance !== !!data.vacance) {
    setHadVacance(!!data.vacance);
    if (hadVacance) setResets((count) => count + 1);
  }

  // read again after each change: the row may have left a filtered table
  const status = data?.status ?? edited.status;
  const alerts = data?.alerts ?? edited.alerts;

  const definedBy =
    data?.vacance?.updatedAt &&
    formatMessage(
      {
        defaultMessage:
          'Ce statut a été défini le {date} à {time}{who, select, self { par vous} someone { par {author}} other {}}',
      },
      {
        author: data.vacance.updatedBy?.name,
        ...dateAndTime(data.vacance.updatedAt),
        who: whoWrote({ currentUserId: user?.id, writer: data.vacance.updatedBy }),
      },
    );

  return (
    <div className="flex flex-col gap-8">
      <PosteHeading
        name={magistrat.name}
        title={
          edited.installationDate ? (
            <FormattedMessage
              defaultMessage="{title} depuis le {date}"
              values={{ date: formatDateOnly(edited.installationDate), title: magistrat.title }}
            />
          ) : (
            magistrat.title
          )
        }
      />

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="fr-mb-0 text-lg font-semibold text-(--text-label-grey)">
            <FormattedMessage defaultMessage="Statut du poste" />
          </h3>
          {canEdit && data?.vacance && <WithdrawVacancePosteButton magistratId={magistrat.id} />}
        </div>
        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <PosteStatusBadge status={status} />
            {status.reason && <VacanceReasonBadge reason={status.reason} />}
            {definedBy && (
              <Tooltip focusable label={definedBy}>
                <i
                  aria-label={definedBy}
                  className="fr-icon-question-line fr-icon--sm text-(--text-action-high-blue-france)"
                  role="img"
                />
              </Tooltip>
            )}
          </div>
          {status.detail && <span className="text-sm">{status.detail}</span>}
        </div>
        {status.hint && <p className="fr-mb-0 text-sm">{status.hint}</p>}
        {alerts.map((alert) => (
          <span className="text-sm text-(--text-mention-grey)" key={alert.id}>
            {alert.shortLabel}
          </span>
        ))}
      </section>

      {!data && error && (
        <VacancePosteLoadFailure error={error} isRetrying={isFetching} onRetry={() => void refetch()} />
      )}
      {data && canEdit && (
        <VacancePosteForm
          key={`${magistrat.id} ${resets}`}
          magistratId={magistrat.id}
          onIncompleteChange={setFormIncomplete}
          rules={data}
          vacance={data.vacance}
        />
      )}
      <PosteCommentSection key={edited.id} onDirtyChange={setCommentDirty} poste={edited.commented} />
    </div>
  );
}

/** a 404: LOLFI moved the magistrat since the table loaded or their poste left the veille des postes */
function VacancePosteLoadFailure(props: { error: Error; isRetrying: boolean; onRetry: () => void }) {
  if (props.error instanceof HttpException && props.error.statusCode === 404) {
    return (
      <Alert
        description={<FormattedMessage defaultMessage="Rechargez la page pour mettre le tableau à jour" />}
        severity="info"
        small
        title={<FormattedMessage defaultMessage="Ce magistrat n'occupe plus ce poste" />}
      />
    );
  }
  return (
    <RetryableLoadFailure
      isRetrying={props.isRetrying}
      onRetry={props.onRetry}
      title={<FormattedMessage defaultMessage="Le statut n'a pas pu être chargé" />}
    />
  );
}
