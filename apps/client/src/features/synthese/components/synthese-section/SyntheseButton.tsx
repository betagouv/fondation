import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback, useMemo } from 'react';
import { FormattedMessage } from 'react-intl';
import { useNavigate } from 'react-router';

import { useIsSg } from '@/features/auth/hooks/roles.hook';
import { useArchivedSession } from '@/shared/context/archived-session';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useCreateSyntheseMutation } from '@queries/synthese.queries';

export function SyntheseButton(props: {
  canRead: boolean;
  hasSynthese: boolean;
  propositionId: string;
  sessionId: string;
}) {
  const { isArchived } = useArchivedSession();
  const isSg = useIsSg();
  const navigate = useNavigate();
  const { mutate, reset, isPending: isCreating } = useCreateSyntheseMutation();

  const link = useMemo(
    () =>
      ROUTE_PATHS.SYNTHESE.replace(':sessionId', props.sessionId).replace(
        ':propositionId',
        props.propositionId,
      ),
    [props.propositionId, props.sessionId],
  );

  const canCreateSynthese = !isArchived && !props.hasSynthese && isSg;

  const createSynthese = useCallback(() => {
    mutate(
      { sessionId: props.sessionId, propositionId: props.propositionId },
      {
        onSuccess: () => navigate(link),
        onSettled: () => reset(),
      },
    );
  }, [link, props.propositionId, props.sessionId, mutate, reset, navigate]);

  if (!props.canRead && !canCreateSynthese) return null;

  if (canCreateSynthese) {
    return (
      <Button
        className="btn-compact"
        disabled={isCreating}
        onClick={createSynthese}
        priority="secondary"
        size="small"
      >
        <FormattedMessage defaultMessage="Écrire une synthèse" />
      </Button>
    );
  }

  return (
    <Button
      className="btn-compact"
      iconId="ri-eye-fill"
      linkProps={{ to: link }}
      priority="tertiary no outline"
      size="small"
    >
      <FormattedMessage defaultMessage="Voir la synthèse" />
    </Button>
  );
}
