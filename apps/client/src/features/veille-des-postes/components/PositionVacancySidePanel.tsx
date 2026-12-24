import Alert from '@codegouvfr/react-dsfr/Alert';
import Button from '@codegouvfr/react-dsfr/Button';
import { type ReactNode, useEffect, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { SidePanel } from '@/shared/ui/side-panel';
import { Tooltip } from '@/shared/ui/tooltip';
import { formatDateOnly, type PlainDateOnly } from '@/utils/date-only.util';
import { isNotFound } from '@/utils/http-exception';
import { whoWrote } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';
import {
  type CommentedPosition,
  type HolderAlert,
  type HolderStatus,
  type PositionVacancy,
  usePositionCommentQuery,
  usePositionVacancyQuery,
} from '@queries/veille-des-postes.queries';

import { PositionCommentSection } from './PositionCommentSection';
import { PositionStatusBadge, VacancyReasonBadge } from './PositionStatusCell';
import { PositionVacancyForm } from './PositionVacancyForm';
import { RetryableLoadFailure } from './RetryableLoadFailure';
import { WithdrawPositionVacancyButton } from './WithdrawPositionVacancyButton';

export const POSITION_VACANCY_SIDE_PANEL_ID = 'position-vacancy-side-panel';

export type EditedPosition = {
  alerts: HolderAlert[];
  commented: CommentedPosition;
  /** the id of its row in the table */
  id: string;
  installationDate: PlainDateOnly | null;
  status: HolderStatus;
} & (
  | {
      courtLabel: string | null;
      /** the title tells the position and its court in a sentence: "Présidente du tribunal judiciaire de Grasse" */
      magistrat: { id: string; name: string; positionId: number; title: string };
    }
  | { courtLabel: string; magistrat: null }
);

export function PositionVacancySidePanel(props: {
  edited: EditedPosition | null;
  /** the form tells what it lacks to be saved: the panel neither closes nor moves */
  isLeaveBlocked: boolean;
  onClose: () => void;
  /** a former holder of the Cour de cassation leaves the table with their vacancy, unlike a court that keeps its row */
  onHolderGone?: () => void;
  onLeaveBlockedChange: (blocked: boolean) => void;
  /** undefined on the last row loaded */
  onNext: (() => void) | undefined;
  /** undefined on the first row */
  onPrevious: (() => void) | undefined;
}) {
  const { canEdit } = useVeilleDesPostesSpace();
  // kept here rather than with the button, gone by then: it outlives a move to another row and back
  const [withdrawn, setWithdrawn] = useState<PositionVacancy | null>(null);

  return (
    <SidePanel
      ariaLabelledBy="position-vacancy-title"
      disableClose={props.isLeaveBlocked}
      // the neighbours often have nothing more to tell a member than their row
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
      id={POSITION_VACANCY_SIDE_PANEL_ID}
      onClose={props.onClose}
      open={!!props.edited}
    >
      {props.edited && (
        <EditedPositionContent
          edited={props.edited}
          onHolderGone={props.onHolderGone}
          onLeaveBlockedChange={props.onLeaveBlockedChange}
          onWithdrawn={setWithdrawn}
          withdrawn={withdrawn}
        />
      )}
    </SidePanel>
  );
}

function EditedPositionContent({
  edited,
  onHolderGone,
  onLeaveBlockedChange,
  onWithdrawn,
  withdrawn,
}: {
  edited: EditedPosition;
  onHolderGone: (() => void) | undefined;
  onLeaveBlockedChange: (isLeaveBlocked: boolean) => void;
  onWithdrawn: (vacancy: PositionVacancy) => void;
  withdrawn: PositionVacancy | null;
}) {
  const [isFormIncomplete, setFormIncomplete] = useState(false);
  const [isCommentDirty, setCommentDirty] = useState(false);
  const isLeaveBlocked = isFormIncomplete || isCommentDirty;

  useEffect(() => {
    onLeaveBlockedChange(isLeaveBlocked);

    return () => onLeaveBlockedChange(false);
  }, [isLeaveBlocked, onLeaveBlockedChange]);

  // the comment stays out of the two contents: one being typed outlives the withdrawal that turns a former
  // holder into a vacant court
  return (
    <div className="flex flex-col gap-8">
      {edited.magistrat ? (
        <PositionVacancyContent
          edited={edited}
          isFormIncomplete={isFormIncomplete}
          magistrat={edited.magistrat}
          onFormIncompleteChange={setFormIncomplete}
          onHolderGone={onHolderGone}
          onWithdrawn={onWithdrawn}
          withdrawn={withdrawn}
        />
      ) : (
        <VacantCourtContent
          commented={edited.commented}
          courtLabel={edited.courtLabel}
          status={edited.status}
        />
      )}
      <PositionCommentSection key={edited.id} onDirtyChange={setCommentDirty} position={edited.commented} />
    </div>
  );
}

function VacantCourtContent(props: {
  commented: CommentedPosition;
  courtLabel: string;
  status: HolderStatus;
}) {
  const { error } = usePositionCommentQuery(props.commented);

  return (
    <>
      <PositionHeading name={props.courtLabel} />
      <section className="flex flex-col gap-4">
        <h3 className="fr-mb-0 text-lg font-semibold text-(--text-label-grey)">
          <FormattedMessage defaultMessage="Statut du poste" />
        </h3>
        <div className="flex flex-col items-start gap-2">
          <PositionStatusBadge status={props.status} />
        </div>
      </section>
      {/* the court left the veille since the table loaded */}
      {isNotFound(error) && (
        <Alert
          description={<FormattedMessage defaultMessage="Rechargez la page pour mettre le tableau à jour" />}
          severity="info"
          small
          title={<FormattedMessage defaultMessage="Cette juridiction n'est plus suivie" />}
        />
      )}
    </>
  );
}

function PositionHeading(props: { isFormerHolder?: boolean; name: string; title?: ReactNode }) {
  return (
    <div className="-mx-8 -mt-8 flex flex-col gap-2 bg-(--background-alt-blue-france) px-8 py-6">
      <div className="flex flex-col gap-2">
        <h2 className="fr-h4 fr-mb-0 text-(--text-title-blue-france)" id="position-vacancy-title">
          {props.name}
        </h2>
        {props.title && <p className="fr-mb-0">{props.title}</p>}
        {props.isFormerHolder && (
          <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
            <FormattedMessage defaultMessage="N'occupe plus le poste" />
          </p>
        )}
      </div>
    </div>
  );
}

function PositionVacancyContent({
  edited,
  isFormIncomplete,
  magistrat,
  onFormIncompleteChange,
  onHolderGone,
  onWithdrawn,
  withdrawn,
}: {
  edited: EditedPosition;
  isFormIncomplete: boolean;
  magistrat: NonNullable<EditedPosition['magistrat']>;
  onFormIncompleteChange: (isIncomplete: boolean) => void;
  onHolderGone: (() => void) | undefined;
  onWithdrawn: (vacancy: PositionVacancy) => void;
  /** the vacancy withdrawn last from the panel */
  withdrawn: PositionVacancy | null;
}) {
  const { formatMessage } = useIntl();
  const dateAndTime = useDateAndTime();
  const { user } = useUser();
  const { canEdit } = useVeilleDesPostesSpace();
  const position = { magistratId: magistrat.id, positionId: magistrat.positionId };
  const { data, error, isFetching, refetch } = usePositionVacancyQuery(position);

  // the form keeps what was typed across the saves: a vacancy gone (withdrawn here or elsewhere) starts it
  // over. Read from the data: the button that withdrew it may be gone before its own callback
  const [resets, setResets] = useState(0);
  const [hadVacancy, setHadVacancy] = useState(!!data?.vacancy);

  if (data && hadVacancy !== !!data.vacancy) {
    setHadVacancy(!!data.vacancy);
    if (hadVacancy) setResets((count) => count + 1);
  }

  // read again after each change: the row may have left a filtered table
  const status = data?.status ?? edited.status;
  const alerts = data?.alerts ?? edited.alerts;
  const isFormerHolder = status.id === 'VACANT';

  // tanstack keeps the last vacancy read once the API no longer finds it
  const isGone = isNotFound(error);
  const isWithdrawn = !!withdrawn && data?.vacancy === withdrawn;

  const isHolderGone = isWithdrawn && data.holderStatus === 'FORMER' && edited.courtLabel === null;
  useEffect(() => {
    if (isHolderGone) onHolderGone?.();
  }, [isHolderGone, onHolderGone]);

  // the court is vacant before the table says so. Without a withdrawal from here a successor took the position
  if (isFormerHolder && isGone && isWithdrawn && edited.courtLabel !== null) {
    return <VacantCourtContent commented={edited.commented} courtLabel={edited.courtLabel} status={status} />;
  }

  const definedBy =
    data?.vacancy?.updatedAt &&
    formatMessage(
      {
        defaultMessage:
          'Ce statut a été défini le {date} à {time}{who, select, self { par vous} someone { par {author}} other {}}',
      },
      {
        author: data.vacancy.updatedBy?.name,
        ...dateAndTime(data.vacancy.updatedAt),
        who: whoWrote({ currentUserId: user?.id, writer: data.vacancy.updatedBy }),
      },
    );

  return (
    <>
      <PositionHeading
        isFormerHolder={isFormerHolder}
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
          {canEdit && data?.vacancy && !isGone && (
            <WithdrawPositionVacancyButton
              commented={edited.commented}
              holderStatus={data.holderStatus}
              // a withdrawal still on its way keeps its own vacancy once the panel moves to another position
              key={`${position.magistratId} ${position.positionId}`}
              onWithdrawn={() => onWithdrawn(data.vacancy!)}
              position={position}
            />
          )}
        </div>
        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <PositionStatusBadge status={status} />
            {status.reason && <VacancyReasonBadge reason={status.reason} />}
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

      {error && (!data || isGone) && (
        <PositionVacancyLoadFailure error={error} isRetrying={isFetching} onRetry={() => void refetch()} />
      )}
      {/* without the form the panel could be left, and what is typed lost */}
      {data && canEdit && (!isGone || isFormIncomplete) && (
        <PositionVacancyForm
          isGone={isGone}
          key={`${position.magistratId} ${position.positionId} ${resets}`}
          onIncompleteChange={onFormIncompleteChange}
          position={position}
          rules={data}
          vacancy={data.vacancy}
        />
      )}
    </>
  );
}

/**
 * a 404: since the table loaded the magistrat left the position without a vacancy declared on them, or it was reset
 * elsewhere or ended by a successor. The position may also have left the veille
 */
function PositionVacancyLoadFailure(props: { error: Error; isRetrying: boolean; onRetry: () => void }) {
  if (isNotFound(props.error)) {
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
