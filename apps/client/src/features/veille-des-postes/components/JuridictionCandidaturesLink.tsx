import type { MouseEvent } from 'react';
import { useIntl } from 'react-intl';
import { generatePath, Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import { areAppelsACandidaturesReleased } from '@/utils/release.utils';
import type { VeilleDesPostesPaths } from '@/utils/route-path.utils';

type VivierPath = VeilleDesPostesPaths[
  | 'VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER'
  | 'VEILLE_DES_POSTES_TRIBUNAL_JUDICIAIRE_VIVIER'];

export function JuridictionCandidaturesLink(props: {
  candidatureCount: number;
  juridiction: { id: string; label: string };
  onClick: (event: MouseEvent, rowId: string) => void;
  rowId: string;
  vivierPath: VivierPath;
}) {
  const { formatMessage } = useIntl();
  if (!areAppelsACandidaturesReleased()) return '-';

  const candidatures = formatMessage(
    { defaultMessage: '{count, plural, one {# candidature} other {# candidatures}}' },
    { count: props.candidatureCount },
  );
  if (props.candidatureCount === 0) return candidatures;

  return (
    <Link
      // the visible text alone would read the same on every row
      aria-label={formatMessage(
        { defaultMessage: '{candidatures} en cours pour la juridiction {juridiction}' },
        { candidatures, juridiction: props.juridiction.label },
      )}
      className="fr-link fr-link--sm"
      onClick={(event) => props.onClick(event, props.rowId)}
      state={FROM_PARENT}
      to={generatePath(props.vivierPath, { juridictionId: props.juridiction.id })}
    >
      {candidatures}
    </Link>
  );
}
