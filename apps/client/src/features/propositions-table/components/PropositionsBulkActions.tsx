import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { excludedJuridictionConflictsOf } from '../context/membre-excluded-juridictions';
import { usePropositionsTable } from '../context/propositions-table.context';
import { useExcludedJuridictionTitles } from '../hooks/useExcludedJuridictionTitles';
import { useObservationsModal } from '@/features/observations/context/ObservationsModalContext';
import { OutcomeBadge } from '@/shared/components/outcome-badge';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import type { PrioriteEnum } from '@/shared/enums/priorite.enum';
import type { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';
import { Dropdown } from '@/shared/ui/dropdown';
import { useToasts } from '@/shared/ui/toast';
import type { UpdatedMembresDeportesDto } from '@api/types';
import { useMembreListQuery } from '@queries/membres.queries';
import {
  useAffectPropositionsRapporteursMutation,
  useDefinePropositionsOutcomeMutation,
  useUpdatePropositionsMembresDeportesMutation,
  useUpdatePropositionsPrioritiesMutation,
  type SessionProposition,
} from '@queries/nomination-sessions.queries';

import {
  PrioritySelect,
  RapporteurSelect,
} from './cells/magistrat-side-panel/components/header/AffectationFields';
import { AffectedExcludingMembresNotice } from './cells/magistrat-side-panel/components/membres-deportes/AffectedExcludingMembresNotice';
import { AffectedMembresDeportesNotice } from './cells/magistrat-side-panel/components/membres-deportes/AffectedMembresDeportesNotice';
import { MembreDeporteSelect } from './cells/magistrat-side-panel/components/membres-deportes/MembreDeporteSelect';
import {
  blockedMembres,
  isNonAffectableOn,
  isNonDeportableOn,
  nonAffectableReasonOn,
  type NonAffectableReason,
} from './cells/magistrat-side-panel/components/membres-deportes/rapporteurs-deportes';
import { RapporteursDeportesNotice } from './cells/magistrat-side-panel/components/membres-deportes/RapporteursDeportesNotice';
import { outcomeRequiresComment } from './cells/proposition-outcome/proposition-outcome.utils';
import { RequiredOutcomeCommentsModal, type OutcomeComment } from './RequiredOutcomeCommentsModal';

function applyChange(
  current: readonly string[],
  change: { added: readonly string[]; removed: readonly string[] },
): string[] {
  const next = new Set([...current, ...change.added]);
  for (const value of change.removed) next.delete(value);

  return [...next];
}

function diff(previous: readonly string[], next: readonly string[]) {
  return {
    added: next.filter((value) => !previous.includes(value)),
    removed: previous.filter((value) => !next.includes(value)),
  };
}

function isChanged(previous: readonly string[], next: readonly string[]): boolean {
  const { added, removed } = diff(previous, next);
  return added.length > 0 || removed.length > 0;
}

function sharedList<T extends string>(
  propositions: readonly SessionProposition[],
  valuesOf: (proposition: SessionProposition) => readonly T[],
): T[] {
  const [first, ...others] = propositions.map((proposition) => [...valuesOf(proposition)].sort());
  if (!first) return [];

  const isShared = others.every(
    (values) => values.length === first.length && values.every((value, index) => value === first[index]),
  );

  return isShared ? first : [];
}

function deporteIdsOf(proposition: SessionProposition): string[] {
  return proposition.membresDeportes.map(({ id }) => id);
}

function sharedMembresDeportes(
  propositions: readonly SessionProposition[],
): UpdatedMembresDeportesDto['membresDeportes'] {
  const isShared = sharedList(propositions, deporteIdsOf).length > 0;

  return isShared ? propositions[0]!.membresDeportes : [];
}

function sharedOutcome(propositions: readonly SessionProposition[]): PropositionOutcomeEnum | null {
  const outcomes = propositions.map((proposition) => proposition.content.outcome?.value ?? null);
  const [first] = outcomes;
  if (!first) return null;

  return outcomes.every((outcome) => outcome === first) ? first : null;
}

export function PropositionsBulkActions(props: {
  onClose: () => void;
  onDeselect: (propositionIds: readonly string[]) => void;
  selectedPropositions: readonly SessionProposition[];
}) {
  const { formatMessage } = useIntl();
  const { formation, outcomes, sessionId } = usePropositionsTable();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const { createOnPropositions } = useObservationsModal();

  const affectRapporteurs = useAffectPropositionsRapporteursMutation();
  const defineOutcome = useDefinePropositionsOutcomeMutation({ sessionId });
  const updateMembresDeportes = useUpdatePropositionsMembresDeportesMutation({ sessionId });
  const updatePriorities = useUpdatePropositionsPrioritiesMutation();

  const { data: membres } = useMembreListQuery({
    formations: ['COMMUN', formation],
    pagination: { pageIndex: 0, pageSize: 100 },
  });

  const availableRapporteurs = useMemo(
    () =>
      (membres?.items ?? []).map((membre) => ({
        firstName: membre.firstName,
        lastName: membre.lastName,
        userId: membre.id,
      })),
    [membres],
  );

  const conflicts = props.selectedPropositions.flatMap((proposition) =>
    excludedJuridictionConflictsOf(
      proposition,
      availableRapporteurs.map(({ userId }) => userId),
    ),
  );
  const excludedTitleByRapporteurId = useExcludedJuridictionTitles(conflicts);

  const onFailure = useCallback(
    () =>
      toasts.error({
        description: formatMessage({
          defaultMessage: 'Réessayez et prévenez le support si cela persiste.',
        }),
        title: formatMessage({ defaultMessage: "L'action groupée a échoué" }),
      }),
    [formatMessage, toasts],
  );

  const shared = useMemo(
    () => ({
      membresDeportes: sharedMembresDeportes(props.selectedPropositions),
      outcome: sharedOutcome(props.selectedPropositions),
      priorities: sharedList(props.selectedPropositions, (proposition) => proposition.priorities),
      rapporteurIds: sharedList(props.selectedPropositions, (proposition) =>
        proposition.rapporteurs.map(({ id }) => id),
      ),
    }),
    [props.selectedPropositions],
  );

  const [rapporteurIds, setRapporteurIds] = useState(shared.rapporteurIds);
  const [priorities, setPriorities] = useState(shared.priorities);
  const [membreDeporteIds, setMembreDeporteIds] = useState(shared.membresDeportes.map(({ id }) => id));
  const [outcome, setOutcome] = useState(shared.outcome);
  const [commentedOutcome, setCommentedOutcome] = useState<PropositionOutcomeEnum | null>(null);

  const hasSelection = props.selectedPropositions.length > 0;
  const canUpdateSelection =
    hasSelection && props.selectedPropositions.every((proposition) => proposition.canUpdate);
  const hasFrozenPropositions = props.selectedPropositions.some((proposition) => !proposition.canUpdate);
  const isApplying =
    affectRapporteurs.isPending ||
    defineOutcome.isPending ||
    updateMembresDeportes.isPending ||
    updatePriorities.isPending;
  const isUpdateDisabled = isApplying || hasFrozenPropositions;

  useEffect(() => {
    setRapporteurIds(shared.rapporteurIds);
    setPriorities(shared.priorities);
    setMembreDeporteIds(shared.membresDeportes.map(({ id }) => id));
    setOutcome(shared.outcome);
  }, [shared]);

  const changeRapporteurs = useCallback(
    async (next: string[]) => {
      if (!hasSelection) return;

      const change = diff(rapporteurIds, next);
      const changedAffectations = props.selectedPropositions
        .map((proposition) => {
          const formerRapporteurIds = proposition.rapporteurs.map(({ id }) => id);
          return {
            formerRapporteurIds,
            propositionId: proposition.id,
            rapporteurIds: applyChange(formerRapporteurIds, {
              added: change.added.filter((id) => !isNonAffectableOn(proposition, id)),
              removed: change.removed,
            }),
          };
        })
        .filter(({ formerRapporteurIds, rapporteurIds }) => isChanged(formerRapporteurIds, rapporteurIds));
      const blockedBy = (reason: NonAffectableReason) =>
        blockedMembres(
          props.selectedPropositions,
          change.added,
          membres?.items ?? [],
          (proposition, membreId) => nonAffectableReasonOn(proposition, membreId) === reason,
        );
      const membresDeportes = blockedBy('DEPORTE');
      const excludingMembres = blockedBy('EXCLUDED_MAGISTRAT');
      if (membresDeportes.length > 0 || excludingMembres.length > 0) {
        const hasOtherPropositions = changedAffectations.length > 0;
        const { isConfirmed } = await waitForConfirmation({
          content: (
            <>
              {membresDeportes.length > 0 && <AffectedMembresDeportesNotice membres={membresDeportes} />}
              {excludingMembres.length > 0 && <AffectedExcludingMembresNotice membres={excludingMembres} />}
              {hasOtherPropositions && (
                <p>
                  <FormattedMessage defaultMessage="L'affectation sera enregistrée sur les autres propositions." />
                </p>
              )}
            </>
          ),
          i18n: hasOtherPropositions
            ? {
                cancel: formatMessage({ defaultMessage: 'Annuler' }),
                confirm: formatMessage({ defaultMessage: 'Affecter' }),
              }
            : { cancel: formatMessage({ defaultMessage: 'Fermer' }), confirm: null },
          title: hasOtherPropositions
            ? formatMessage({ defaultMessage: 'Affectation impossible sur certaines propositions' })
            : formatMessage({ defaultMessage: 'Affectation impossible' }),
        });
        if (!isConfirmed) return;
      }

      setRapporteurIds(next);
      // the API refuses an empty affectation
      if (changedAffectations.length === 0) return;

      affectRapporteurs.mutate(
        {
          affectations: changedAffectations.map(({ propositionId, rapporteurIds }) => ({
            propositionId,
            rapporteurIds,
          })),
          sessionId,
        },
        { onError: onFailure },
      );
    },
    [
      affectRapporteurs,
      formatMessage,
      hasSelection,
      membres,
      onFailure,
      props.selectedPropositions,
      rapporteurIds,
      sessionId,
      waitForConfirmation,
    ],
  );

  const clearRapporteurs = useCallback(() => {
    if (!hasSelection) return;

    setRapporteurIds([]);

    affectRapporteurs.mutate(
      {
        affectations: props.selectedPropositions.map((proposition) => ({
          propositionId: proposition.id,
          rapporteurIds: [],
        })),
        sessionId,
      },
      { onError: onFailure },
    );
  }, [affectRapporteurs, hasSelection, onFailure, props.selectedPropositions, sessionId]);

  const changePriorities = useCallback(
    (next: PrioriteEnum[]) => {
      if (!hasSelection) return;

      const change = diff(priorities, next);
      setPriorities(next);

      updatePriorities.mutate(
        {
          items: props.selectedPropositions.map((proposition) => ({
            priorities: applyChange(proposition.priorities, change) as PrioriteEnum[],
            propositionId: proposition.id,
          })),
          sessionId,
        },
        { onError: onFailure },
      );
    },
    [hasSelection, onFailure, priorities, props.selectedPropositions, sessionId, updatePriorities],
  );

  const changeMembresDeportes = useCallback(
    async (next: string[]) => {
      if (!hasSelection) return;

      const change = diff(membreDeporteIds, next);
      const items = props.selectedPropositions.map((proposition) => ({
        before: deporteIdsOf(proposition),
        membreIds: applyChange(deporteIdsOf(proposition), {
          added: change.added.filter((id) => !isNonDeportableOn(proposition, id)),
          removed: change.removed,
        }),
        propositionId: proposition.id,
      }));
      const rapporteurs = blockedMembres(
        props.selectedPropositions,
        change.added,
        membres?.items ?? [],
        isNonDeportableOn,
      );
      if (rapporteurs.length > 0) {
        const hasOtherPropositions = items.some(({ before, membreIds }) => isChanged(before, membreIds));
        const { isConfirmed } = await waitForConfirmation({
          content: (
            <>
              <RapporteursDeportesNotice rapporteurs={rapporteurs} />
              {hasOtherPropositions && (
                <p>
                  <FormattedMessage defaultMessage="Le déport sera enregistré sur les autres propositions." />
                </p>
              )}
            </>
          ),
          i18n: hasOtherPropositions
            ? {
                cancel: formatMessage({ defaultMessage: 'Annuler' }),
                confirm: formatMessage({ defaultMessage: 'Déporter' }),
              }
            : { cancel: formatMessage({ defaultMessage: 'Fermer' }), confirm: null },
          title: hasOtherPropositions
            ? formatMessage({ defaultMessage: 'Déport impossible sur certaines propositions' })
            : formatMessage({ defaultMessage: 'Déport impossible' }),
        });
        if (!isConfirmed) return;
      }

      setMembreDeporteIds(next);

      updateMembresDeportes.mutate(
        { items: items.map(({ membreIds, propositionId }) => ({ membreIds, propositionId })) },
        { onError: onFailure },
      );
    },
    [
      formatMessage,
      hasSelection,
      membres,
      onFailure,
      props.selectedPropositions,
      updateMembresDeportes,
      membreDeporteIds,
      waitForConfirmation,
    ],
  );

  const chooseOutcome = useCallback(
    (value: string | null) => {
      if (!hasSelection) return;

      const next = value as PropositionOutcomeEnum | null;
      if (next && outcomeRequiresComment(outcomes, next)) return setCommentedOutcome(next);

      setOutcome(next);
      defineOutcome.mutate(
        {
          items: props.selectedPropositions.map((proposition) => ({
            comment: next ? (proposition.content.outcome?.comment ?? null) : null,
            propositionId: proposition.id,
          })),
          outcome: next,
        },
        { onError: onFailure },
      );
    },
    [defineOutcome, hasSelection, onFailure, outcomes, props.selectedPropositions],
  );

  const saveOutcomeComments = useCallback(
    (items: readonly OutcomeComment[]) => {
      defineOutcome.mutate({ items, outcome: commentedOutcome }, { onError: onFailure });
      setOutcome(commentedOutcome);
      setCommentedOutcome(null);
    },
    [commentedOutcome, defineOutcome, onFailure],
  );

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-6">
        <PrioritySelect disabled={isUpdateDisabled} onChange={changePriorities} value={priorities} />
        <RapporteurSelect
          available={availableRapporteurs}
          disabled={isUpdateDisabled}
          excludedTitleByRapporteurId={excludedTitleByRapporteurId}
          onChange={changeRapporteurs}
          onClear={clearRapporteurs}
          value={rapporteurIds}
        />
        {canUpdateSelection && (
          <MembreDeporteSelect
            disabled={isApplying}
            label={<FormattedMessage defaultMessage="Membres déportés" />}
            membresDeportes={shared.membresDeportes}
            onChange={changeMembresDeportes}
            value={membreDeporteIds}
          />
        )}
        <Dropdown
          disabled={isUpdateDisabled}
          label={<FormattedMessage defaultMessage="Choisir une issue" />}
          onSelect={chooseOutcome}
          options={outcomes.map(({ value }) => ({
            label: <OutcomeBadge formation={formation} outcome={value} small={false} />,
            value,
          }))}
          placeholder={<FormattedMessage defaultMessage="Sélectionner" />}
          selected={outcome}
        />
        <Button
          disabled={!hasSelection}
          iconId="fr-icon-add-line"
          onClick={() =>
            createOnPropositions({
              items: props.selectedPropositions.map((proposition) => ({
                id: proposition.id,
                name: proposition.content.nomMagistrat,
              })),
              sessionId,
            })
          }
          priority="secondary"
        >
          <FormattedMessage defaultMessage="Ajouter une observation" />
        </Button>
        {hasFrozenPropositions && (
          <>
            <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
              <FormattedMessage defaultMessage="La sélection contient des propositions figées : seule une observation peut leur être ajoutée." />
            </p>
            <Button
              onClick={() =>
                props.onDeselect(
                  props.selectedPropositions
                    .filter((proposition) => !proposition.canUpdate)
                    .map(({ id }) => id),
                )
              }
              priority="tertiary"
              size="small"
            >
              <FormattedMessage defaultMessage="Retirer les propositions figées de la sélection" />
            </Button>
          </>
        )}
      </div>

      <Button iconId="fr-icon-close-line" onClick={props.onClose} priority="tertiary no outline">
        <FormattedMessage defaultMessage="Fermer" />
      </Button>

      {commentedOutcome && (
        <RequiredOutcomeCommentsModal
          onClosed={() => setCommentedOutcome(null)}
          onConfirm={saveOutcomeComments}
          onDrop={() => setCommentedOutcome(null)}
          open
          outcome={commentedOutcome}
          propositions={props.selectedPropositions}
        />
      )}
    </div>
  );
}
