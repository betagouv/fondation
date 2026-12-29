import { useCallback, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';

import { useNominationFilesTable } from '@/features/nomination-files-table/context/files-table.context';
import type { PrioriteEnum } from '@/shared/enums/priorite.enum';
import { useToasts } from '@/shared/ui/toast';
import { useMembreListQuery } from '@queries/membres.queries';
import {
  useAffectNominationFilesRapporteursMutation,
  useUpdateNominationFilesPrioritiesMutation,
  type SessionNominationFile,
} from '@queries/nomination-sessions.queries';

export function useAffectation(props: {
  nominationFile: SessionNominationFile;
  onSaved: () => void;
  sessionId: string;
}) {
  const { nominationFile, onSaved, sessionId } = props;
  const { canManage, formation } = useNominationFilesTable();

  const [priorities, setPriorities] = useState<PrioriteEnum[]>(() => [...nominationFile.priorities]);
  const [rapporteurIds, setRapporteurIds] = useState<string[]>(() =>
    nominationFile.rapporteurs.map((rapporteur) => rapporteur.id),
  );

  // the list of membres is reserved to the secrétariat général: a membre opening the panel would get a 403
  const { data } = useMembreListQuery({
    enabled: canManage,
    formations: ['COMMUN', formation],
    pagination: { pageIndex: 0, pageSize: 100 },
  });

  const availableRapporteurs = useMemo(
    () =>
      (data?.items ?? []).map((membre) => ({
        firstName: membre.firstName,
        lastName: membre.lastName,
        userId: membre.id,
      })),
    [data],
  );

  // a rapporteur deactivated since is no longer offered, but stays on the file until removed
  const selectedRapporteurs = useMemo(() => {
    const byId = new Map(
      [
        ...nominationFile.rapporteurs.map(({ firstName, id, lastName }) => ({
          firstName,
          lastName,
          userId: id,
        })),
        ...availableRapporteurs,
      ].map((rapporteur) => [rapporteur.userId, rapporteur] as const),
    );
    return rapporteurIds.map((id) => byId.get(id)).filter((rapporteur) => !!rapporteur);
  }, [availableRapporteurs, nominationFile.rapporteurs, rapporteurIds]);

  const prioritiesDirty = !sameValuesIgnoringOrder(priorities, nominationFile.priorities);
  const rapporteursDirty = !sameValuesIgnoringOrder(
    rapporteurIds,
    nominationFile.rapporteurs.map((rapporteur) => rapporteur.id),
  );

  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const affectRapporteurs = useAffectNominationFilesRapporteursMutation();
  const updatePriorities = useUpdateNominationFilesPrioritiesMutation();
  const isPending = affectRapporteurs.isPending || updatePriorities.isPending;

  const save = useCallback(() => {
    const nominationFileId = nominationFile.id;

    void Promise.allSettled([
      rapporteursDirty &&
        affectRapporteurs.mutateAsync({ affectations: [{ nominationFileId, rapporteurIds }], sessionId }),
      prioritiesDirty &&
        updatePriorities.mutateAsync({ items: [{ nominationFileId, priorities }], sessionId }),
    ]).then(([rapporteurs, priorities]) => {
      const rapporteursFailed = rapporteurs.status === 'rejected';
      const prioritiesFailed = priorities.status === 'rejected';
      if (!rapporteursFailed && !prioritiesFailed) return onSaved();

      toasts.error({
        description: formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
        title:
          rapporteursFailed && prioritiesFailed
            ? formatMessage({ defaultMessage: "Les rapporteurs et les priorités n'ont pas été enregistrés" })
            : rapporteursFailed
              ? formatMessage({ defaultMessage: "Les rapporteurs n'ont pas été enregistrés" })
              : formatMessage({ defaultMessage: "Les priorités n'ont pas été enregistrées" }),
      });
    });
  }, [
    affectRapporteurs,
    formatMessage,
    nominationFile.id,
    onSaved,
    priorities,
    prioritiesDirty,
    rapporteurIds,
    rapporteursDirty,
    sessionId,
    toasts,
    updatePriorities,
  ]);

  return {
    availableRapporteurs,
    isPending,
    priorities,
    prioritiesDirty,
    rapporteurIds,
    rapporteursDirty,
    save,
    selectedRapporteurs,
    setPriorities,
    setRapporteurIds,
  };
}

export function sameValuesIgnoringOrder(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((value) => set.has(value));
}
