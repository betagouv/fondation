import { FormattedMessage } from 'react-intl';

import { useOutcomeCommentDialog } from '../../../proposition-outcome/OutcomeCommentModalContext';
import { outcomeRequiresComment } from '../../../proposition-outcome/proposition-outcome.utils';
import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import { OutcomeBadge } from '@/shared/components/outcome-badge';
import type { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';
import { Dropdown } from '@/shared/ui/dropdown';
import {
  useDefinePropositionOutcomeMutation,
  type SessionProposition,
} from '@queries/nomination-sessions.queries';

export function OutcomeSelect(props: { proposition: SessionProposition }) {
  const { formation, sessionId, outcomes } = usePropositionsTable();
  const { waitForOutcomeComment } = useOutcomeCommentDialog();
  const { mutate, reset } = useDefinePropositionOutcomeMutation({
    propositionId: props.proposition.id,
    sessionId,
  });

  const current = props.proposition.content.outcome?.value ?? null;
  const currentComment = props.proposition.content.outcome?.comment ?? null;

  const save = (outcome: PropositionOutcomeEnum, comment: string | null) => {
    mutate({ comment, outcome }, { onSettled: () => reset() });
  };

  const select = async (next: PropositionOutcomeEnum | null) => {
    if (next === null) {
      mutate({ comment: null, outcome: null });
      return;
    }

    if (!outcomeRequiresComment(outcomes, next)) {
      save(next, currentComment);
      return;
    }

    const event = await waitForOutcomeComment(next, { comment: currentComment, outcome: current });
    if (event.type === 'drop') {
      reset();
      return;
    }

    save(next, event.value);
  };

  const options = outcomes.map(({ value }) => ({
    value,
    label: <OutcomeBadge formation={formation} outcome={value} small={false} />,
  }));

  return (
    <Dropdown
      label={<FormattedMessage defaultMessage="Ajouter l'issue" />}
      onSelect={(value) => select(value as PropositionOutcomeEnum | null)}
      options={options}
      placeholder={<FormattedMessage defaultMessage="Sélectionner" />}
      selected={current}
    />
  );
}
