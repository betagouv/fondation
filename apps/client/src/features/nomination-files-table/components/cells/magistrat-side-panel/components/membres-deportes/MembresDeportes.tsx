import { defineMessage, FormattedMessage, useIntl, type MessageDescriptor } from 'react-intl';

import { useNominationFilesTable } from '@/features/nomination-files-table/context/files-table.context';
import { MembreTagSelect } from '@/shared/components/membre-tag-select';
import { membreFullName } from '@/utils/user.utils';
import type { UpdatedMembresDeportesDto } from '@api/types';
import { useMembreListQuery } from '@queries/membres.queries';
import {
  useUpdateMembresDeportesMutation,
  type SessionNominationFile,
} from '@queries/nomination-sessions.queries';

const NON_DEPORTABLE_LABELS = {
  RAPPORTEUR: defineMessage({ defaultMessage: '{name} (rapporteur)' }),
} satisfies Record<SessionNominationFile['nonDeportableMembres'][number]['reason'], MessageDescriptor>;

export function MembresDeportes(props: {
  membresDeportes: UpdatedMembresDeportesDto['membresDeportes'];
  nominationFile: SessionNominationFile;
}) {
  const { membresDeportes, nominationFile } = props;
  const { formation, sessionId } = useNominationFilesTable();
  const {
    isError: saveFailed,
    isPending,
    mutate,
    variables,
  } = useUpdateMembresDeportesMutation(nominationFile.id);
  const { formatMessage } = useIntl();
  const { data } = useMembreListQuery({
    formations: ['COMMUN', formation],
    pagination: { pageIndex: 0, pageSize: 100 },
  });

  const selectedIds = isPending ? variables.membreIds : membresDeportes.map(({ id }) => id);
  // a membre deactivated since stays among the membres déportés, absent from the membre list
  const membres = new Map([...membresDeportes, ...(data?.items ?? [])].map((membre) => [membre.id, membre]));
  const reasons = new Map(nominationFile.nonDeportableMembres.map(({ id, reason }) => [id, reason]));
  const updateDeports = (membreIds: string[]) => mutate({ membreIds, sessionId });

  return (
    <div className="fr-mb-2v">
      <MembreTagSelect
        disabled={!nominationFile.canUpdate}
        hint={
          nominationFile.canUpdate && (
            <FormattedMessage defaultMessage="Un rapporteur ne peut pas se déporter : retirez-le d'abord de l'affectation, puis publiez-la s'il est rapporteur dans la version publiée." />
          )
        }
        label={<FormattedMessage defaultMessage="Ajouter un membre qui se déporte" />}
        onAdd={(id) => updateDeports([...selectedIds, id])}
        onRemove={(id) => updateDeports(selectedIds.filter((selectedId) => selectedId !== id))}
        options={(data?.items ?? [])
          .filter(({ id }) => !selectedIds.includes(id))
          .sort((a, b) => a.lastName.localeCompare(b.lastName))
          .map((membre) => {
            const reason = reasons.get(membre.id);
            const name = membreFullName(membre);
            return {
              disabled: !!reason,
              id: membre.id,
              label: reason ? formatMessage(NON_DEPORTABLE_LABELS[reason], { name }) : name,
            };
          })}
        placeholder={<FormattedMessage defaultMessage="Sélectionner" />}
        removeTitle={(membre) =>
          formatMessage({ defaultMessage: 'Retirer le déport de {membre}' }, { membre })
        }
        // in protocol order, the one the official report prints, once saved: a membre being added shows last until then
        selected={selectedIds.flatMap((id) => {
          const membre = membres.get(id);
          return membre ? [{ id, label: membreFullName(membre) }] : [];
        })}
      />
      {saveFailed && (
        <p className="fr-error-text fr-mb-0" role="alert">
          <FormattedMessage defaultMessage="L'enregistrement a échoué" />
        </p>
      )}
    </div>
  );
}
