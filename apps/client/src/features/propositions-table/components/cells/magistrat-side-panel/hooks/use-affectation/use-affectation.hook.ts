import { useCallback, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';

import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import type { PrioriteEnum } from '@/shared/enums/priorite.enum';
import { useToasts } from '@/shared/ui/toast';
import { useMembreListQuery } from '@queries/membres.queries';
import {
  useAffectPropositionsRapporteursMutation,
  useUpdatePropositionsPrioritiesMutation,
  type SessionProposition,
} from '@queries/nomination-sessions.queries';

export function useAffectation(props: {
  onSaved: () => void;
  proposition: SessionProposition;
  sessionId: string;
}) {
  const { onSaved, proposition, sessionId } = props;
  const { canManage, formation } = usePropositionsTable();

  const [priorities, setPriorities] = useState<PrioriteEnum[]>(() => [...proposition.priorities]);
  const [rapporteurIds, setRapporteurIds] = useState<string[]>(() =>
    proposition.rapporteurs.map((rapporteur) => rapporteur.id),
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

  // a rapporteur deactivated since is no longer offered, but stays on the proposition until removed
  const selectedRapporteurs = useMemo(() => {
    const byId = new Map(
      [
        ...proposition.rapporteurs.map(({ firstName, id, lastName }) => ({
          firstName,
          lastName,
          userId: id,
        })),
        ...availableRapporteurs,
      ].map((rapporteur) => [rapporteur.userId, rapporteur] as const),
    );
    return rapporteurIds.map((id) => byId.get(id)).filter((rapporteur) => !!rapporteur);
  }, [availableRapporteurs, proposition.rapporteurs, rapporteurIds]);

  const prioritiesDirty = !sameValuesIgnoringOrder(priorities, proposition.priorities);
  const rapporteursDirty = !sameValuesIgnoringOrder(
    rapporteurIds,
    proposition.rapporteurs.map((rapporteur) => rapporteur.id),
  );

  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const affectRapporteurs = useAffectPropositionsRapporteursMutation();
  const updatePriorities = useUpdatePropositionsPrioritiesMutation();
  const isPending = affectRapporteurs.isPending || updatePriorities.isPending;

  const save = useCallback(() => {
    const propositionId = proposition.id;

    void Promise.allSettled([
      rapporteursDirty &&
        affectRapporteurs.mutateAsync({ affectations: [{ propositionId, rapporteurIds }], sessionId }),
      prioritiesDirty && updatePriorities.mutateAsync({ items: [{ priorities, propositionId }], sessionId }),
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
    onSaved,
    priorities,
    prioritiesDirty,
    proposition.id,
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
