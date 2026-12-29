import Tag from '@codegouvfr/react-dsfr/Tag';
import { useIntl } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';
import { membreFullName } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';

import { RapporteurTag } from './RapporteurTag';

export function RapporteurTagList(props: {
  max?: number;
  rapporteurs: readonly { excludedTitle?: string; firstName: string; id: string; lastName: string }[];
}) {
  const intl = useIntl();
  const { user } = useUser();
  if (props.rapporteurs.length === 0) return null;

  const rapporteurs = props.rapporteurs
    .map((rapporteur) => ({ ...rapporteur, isCurrentUser: rapporteur.id === user?.id }))
    .toSorted(
      (a, b) => Number(b.isCurrentUser) - Number(a.isCurrentUser) || a.lastName.localeCompare(b.lastName),
    );
  const max = props.max ?? 3;
  const hidden = rapporteurs.slice(max);

  return (
    <ul className="fr-m-0 fr-p-0 flex list-none flex-row flex-wrap items-center gap-x-2 gap-y-1">
      {rapporteurs.slice(0, max).map((rapporteur) => (
        <li className="fr-p-0" key={rapporteur.id}>
          <RapporteurTag
            excludedTitle={rapporteur.excludedTitle}
            isCurrentUser={rapporteur.isCurrentUser}
            rapporteur={rapporteur}
          />
        </li>
      ))}
      {hidden.length > 0 ? (
        <li className="fr-p-0">
          <Tooltip
            label={intl.formatList(
              hidden.map((rapporteur) =>
                rapporteur.isCurrentUser
                  ? intl.formatMessage({ defaultMessage: 'Vous' })
                  : membreFullName(rapporteur),
              ),
              { type: 'conjunction' },
            )}
          >
            <Tag>+{hidden.length}</Tag>
          </Tooltip>
        </li>
      ) : null}
    </ul>
  );
}
