import { FormattedMessage } from 'react-intl';

import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { usePropositionAuditionHistoryQuery } from '@queries/auditions.queries';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { AuditionDateForm } from './AuditionDateForm';
import { AuditionRequestToggle } from './AuditionRequestToggle';

export const AUDITION_SECTION_ID = 'magistrat-audition-section';

export function AuditionDate(props: { editable: boolean; proposition: SessionProposition }) {
  const { editable, proposition } = props;
  const { sessionId } = usePropositionsTable();

  if (!editable && !proposition.auditionDate) {
    // shown to the secretariat only, which is told why it can no longer schedule one
    return (
      <div id={AUDITION_SECTION_ID}>
        <h3 className="fr-mb-4v text-xl font-semibold">
          <FormattedMessage defaultMessage="Audition" />
        </h3>
        <p className="fr-mb-0 text-(--text-mention-grey)">
          {proposition.content.lockedReason === 'ARCHIVED_SESSION' ? (
            <FormattedMessage defaultMessage="La session est archivée : aucune audition ne peut plus être programmée." />
          ) : (
            <FormattedMessage defaultMessage="Une issue définitive a été renseignée pour ce dossier : aucune audition ne peut plus être programmée." />
          )}
        </p>
      </div>
    );
  }

  return (
    <div id={AUDITION_SECTION_ID}>
      <AuditionDateForm
        editable={editable}
        initialAuditionDate={proposition.auditionDate}
        initialAuditionTime={proposition.auditionTime}
        // the date goes when the audition is dismissed: the form starts again from what is saved
        key={JSON.stringify([proposition.auditionDate, proposition.auditionTime])}
        sessionId={sessionId}
        target={{ propositionId: proposition.id, type: 'PROPOSITION' }}
        withSchedule={proposition.auditionRequired}
      >
        <AuditionRequestToggle proposition={proposition} sessionId={sessionId} />
      </AuditionDateForm>
      {proposition.auditionDate && (
        <AuditionScheduleAuthor propositionId={proposition.id} sessionId={sessionId} />
      )}
    </div>
  );
}

function AuditionScheduleAuthor(props: { propositionId: string; sessionId: string }) {
  const dateAndTime = useDateAndTime();
  const { data: history } = usePropositionAuditionHistoryQuery(props);
  const scheduled = history?.scheduled;

  if (!scheduled) return null;

  return (
    <p className="fr-text--xs fr-mt-2v fr-mb-0 text-(--text-mention-grey)">
      <FormattedMessage
        defaultMessage="La date d'audition a été programmée le {date} à {time}{known, select, yes { par {name}} other {}}"
        values={{
          ...dateAndTime(scheduled.at),
          known: scheduled.by ? 'yes' : 'no',
          name: scheduled.by?.name,
        }}
      />
    </p>
  );
}
