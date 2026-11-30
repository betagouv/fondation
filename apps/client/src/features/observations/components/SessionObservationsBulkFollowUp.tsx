import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';

import { useObservationFollowUpCommentDialog } from '@/features/observations/context/ObservationFollowUpCommentContext';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import {
  ObservationFollowUpEnum,
  ObservationFollowUpEnumMessages,
} from '@/shared/enums/observation-follow-up.enum';
import { Dropdown } from '@/shared/ui/dropdown';
import { useToasts } from '@/shared/ui/toast';
import { type SessionObservation, useFollowUpOnObservationsMutation } from '@queries/observations.queries';

import { ObservationFollowUpTag } from './ObservationFollowUpTag';

const NO_FOLLOW_UP = 'NONE';

type FollowUp = { comment: string | null; followUp: ObservationFollowUpEnum | null };

/** the observations whose suite or comment the new one overwrites: adding a suite or a comment replaces nothing */
function replacedBy(observations: readonly SessionObservation[], next: FollowUp) {
  return observations.flatMap((observation) => {
    if (observation.followUp === null) return [];

    const commentChange =
      observation.followUpComment === null || observation.followUpComment === next.comment
        ? 'none'
        : next.comment === null
          ? 'removed'
          : 'replaced';
    if (observation.followUp === next.followUp && commentChange === 'none') return [];

    return [{ commentChange, followUp: observation.followUp, observation }];
  });
}

/** closes on « Fermer » and once the suite is saved */
export function SessionObservationsBulkFollowUp(props: {
  onClose: () => void;
  selected: readonly SessionObservation[];
  sessionId: string;
  totalCount: number;
}) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const { waitForComment } = useObservationFollowUpCommentDialog();
  const { waitForConfirmation } = useConfirmModal();
  const followUpOnObservations = useFollowUpOnObservationsMutation({ sessionId: props.sessionId });

  const choose = async (value: string | null) => {
    if (value === null) return;

    const followUp = value === NO_FOLLOW_UP ? null : (value as ObservationFollowUpEnum);
    const count = props.selected.length;
    let comment: string | null = null;
    if (followUp) {
      const event = await waitForComment({ count, followUp });
      if (event.type === 'drop') return;
      comment = event.value;
    }

    const replaced = replacedBy(props.selected, { comment, followUp });
    const label = (enumValue: ObservationFollowUpEnum) =>
      formatMessage(ObservationFollowUpEnumMessages[enumValue]);
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <>
          <p>
            {followUp ? (
              <FormattedMessage
                defaultMessage="Vous donnez la suite <b>{followUp}</b> à {count, plural, one {# observation} other {# observations}}."
                values={{ b: (chunks) => <strong>{chunks}</strong>, count, followUp: label(followUp) }}
              />
            ) : (
              // only the observations with a suite lose one: all of them are in the list below
              <FormattedMessage
                defaultMessage="{count, plural, =0 {Aucune des observations sélectionnées n'a de suite.} one {Vous retirez la suite d'une observation.} other {Vous retirez la suite de # observations.}}"
                values={{ count: replaced.length }}
              />
            )}
          </p>
          {replaced.length > 0 && (
            <>
              <p className="fr-mb-1v">
                {followUp ? (
                  <FormattedMessage defaultMessage="Ces suites seront remplacées :" />
                ) : (
                  <FormattedMessage defaultMessage="Ces suites seront retirées :" />
                )}
              </p>
              <ul>
                {replaced.map(({ commentChange, followUp: current, observation }) => (
                  <li key={observation.id}>
                    <FormattedMessage
                      defaultMessage="{observant}, {number, select, none {dossier sans numéro} other {dossier n° {number}}} : {followUp}{commentChange, select, removed {, commentaire supprimé} replaced {, commentaire remplacé} other {}}"
                      values={{
                        commentChange,
                        followUp: label(current),
                        number: observation.nominationFile.number ?? 'none',
                        observant: observation.observant.name,
                      }}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ),
      i18n: {
        cancel: formatMessage({ defaultMessage: 'Annuler' }),
        confirm: formatMessage(
          {
            defaultMessage: '{count, plural, one {Qualifier # observation} other {Qualifier # observations}}',
          },
          { count },
        ),
      },
      title: formatMessage({ defaultMessage: 'Qualifier les observations' }),
    });
    if (!isConfirmed) return;

    followUpOnObservations.mutate(
      { comment, followUp, observationIds: props.selected.map(({ id }) => id) },
      {
        onError: () =>
          toasts.error({
            description: formatMessage({
              defaultMessage:
                "Aucune observation n'a changé. Réessayez et prévenez le support si cela persiste.",
            }),
            title: formatMessage({ defaultMessage: 'La qualification des observations a échoué' }),
          }),
        onSuccess: props.onClose,
      },
    );
  };

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-6">
        <p aria-live="polite" className="fr-m-0 text-sm">
          <FormattedMessage
            defaultMessage={`{count, plural,
              one {1 observation sélectionnée sur {total, number}}
              other {{count, number} observations sélectionnées sur {total, number}}}`}
            values={{ count: props.selected.length, total: props.totalCount }}
          />
        </p>
        <Dropdown
          disabled={followUpOnObservations.isPending}
          label={<FormattedMessage defaultMessage="Choisir une suite" />}
          onSelect={choose}
          options={[
            ...Object.values(ObservationFollowUpEnum).map((value) => ({
              label: <ObservationFollowUpTag followUp={value} />,
              value,
            })),
            { label: <FormattedMessage defaultMessage="Aucune suite" />, value: NO_FOLLOW_UP },
          ]}
          placeholder={<FormattedMessage defaultMessage="Sélectionner" />}
          selected={null}
        />
      </div>

      <Button iconId="fr-icon-close-line" onClick={props.onClose} priority="tertiary no outline">
        <FormattedMessage defaultMessage="Fermer" />
      </Button>
    </div>
  );
}
