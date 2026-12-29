import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useNominationFilesTable } from '../context/files-table.context';
import { excludedJuridictionConflictsOf } from '../context/member-excluded-juridictions';
import { useExcludedJuridictionTitles } from '../hooks/useExcludedJuridictionTitles';
import { useObservationsModal } from '@/features/observations/context/ObservationsModalContext';
import { OutcomeBadge } from '@/shared/components/outcome-badge';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import type { NominationFileOutcomeEnum } from '@/shared/enums/nomination-file-outcome.enum';
import type { PrioriteEnum } from '@/shared/enums/priorite.enum';
import { Dropdown } from '@/shared/ui/dropdown';
import { useToasts } from '@/shared/ui/toast';
import type { UpdatedMembresDeportesDto } from '@api/types';
import { useMemberListQuery } from '@queries/members.queries';
import {
  useAffectNominationFilesReportersMutation,
  useDefineNominationFilesOutcomeMutation,
  useUpdateNominationFilesMembresDeportesMutation,
  useUpdateNominationFilesPrioritiesMutation,
  type SessionNominationFile,
} from '@queries/nomination-sessions.queries';

import {
  PrioritySelect,
  ReporterSelect,
} from './cells/magistrat-side-panel/components/header/AffectationFields';
import { AffectedExcludingMembersNotice } from './cells/magistrat-side-panel/components/membres-deportes/AffectedExcludingMembersNotice';
import { AffectedMembresDeportesNotice } from './cells/magistrat-side-panel/components/membres-deportes/AffectedMembresDeportesNotice';
import { MembreDeporteSelect } from './cells/magistrat-side-panel/components/membres-deportes/MembreDeporteSelect';
import {
  blockedMembers,
  isNonAffectableOn,
  isNonDeportableOn,
  nonAffectableReasonOn,
  type NonAffectableReason,
} from './cells/magistrat-side-panel/components/membres-deportes/reporters-deportes';
import { ReportersDeportesNotice } from './cells/magistrat-side-panel/components/membres-deportes/ReportersDeportesNotice';
import { outcomeRequiresComment } from './cells/nomination-file-outcome/nomination-file-outcome.utils';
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
  files: readonly SessionNominationFile[],
  valuesOf: (file: SessionNominationFile) => readonly T[],
): T[] {
  const [first, ...others] = files.map((file) => [...valuesOf(file)].sort());
  if (!first) return [];

  const isShared = others.every(
    (values) => values.length === first.length && values.every((value, index) => value === first[index]),
  );

  return isShared ? first : [];
}

function deporteIdsOf(file: SessionNominationFile): string[] {
  return file.membresDeportes.map(({ id }) => id);
}

function sharedMembresDeportes(
  files: readonly SessionNominationFile[],
): UpdatedMembresDeportesDto['membresDeportes'] {
  const isShared = sharedList(files, deporteIdsOf).length > 0;

  return isShared ? files[0]!.membresDeportes : [];
}

function sharedOutcome(files: readonly SessionNominationFile[]): NominationFileOutcomeEnum | null {
  const outcomes = files.map((file) => file.content.outcome?.value ?? null);
  const [first] = outcomes;
  if (!first) return null;

  return outcomes.every((outcome) => outcome === first) ? first : null;
}

export function NominationFilesBulkActions(props: {
  onClose: () => void;
  onDeselect: (nominationFileIds: readonly string[]) => void;
  selectedFiles: readonly SessionNominationFile[];
}) {
  const { formatMessage } = useIntl();
  const { formation, outcomes, sessionId } = useNominationFilesTable();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const { createOnPropositions } = useObservationsModal();

  const affectReporters = useAffectNominationFilesReportersMutation();
  const defineOutcome = useDefineNominationFilesOutcomeMutation({ sessionId });
  const updateMembresDeportes = useUpdateNominationFilesMembresDeportesMutation({ sessionId });
  const updatePriorities = useUpdateNominationFilesPrioritiesMutation();

  const { data: members } = useMemberListQuery({
    formations: ['COMMUN', formation],
    pagination: { pageIndex: 0, pageSize: 100 },
  });

  const availableReporters = useMemo(
    () =>
      (members?.items ?? []).map((member) => ({
        firstName: member.firstName,
        lastName: member.lastName,
        userId: member.id,
      })),
    [members],
  );

  const conflicts = props.selectedFiles.flatMap((file) =>
    excludedJuridictionConflictsOf(
      file,
      availableReporters.map(({ userId }) => userId),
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
      membresDeportes: sharedMembresDeportes(props.selectedFiles),
      outcome: sharedOutcome(props.selectedFiles),
      priorities: sharedList(props.selectedFiles, (file) => file.priorities),
      reporterIds: sharedList(props.selectedFiles, (file) => file.reporters.map(({ id }) => id)),
    }),
    [props.selectedFiles],
  );

  const [reporterIds, setReporterIds] = useState(shared.reporterIds);
  const [priorities, setPriorities] = useState(shared.priorities);
  const [membreDeporteIds, setMembreDeporteIds] = useState(shared.membresDeportes.map(({ id }) => id));
  const [outcome, setOutcome] = useState(shared.outcome);
  const [commentedOutcome, setCommentedOutcome] = useState<NominationFileOutcomeEnum | null>(null);

  const hasSelection = props.selectedFiles.length > 0;
  const canUpdateSelection = hasSelection && props.selectedFiles.every((file) => file.canUpdate);
  const hasFrozenFiles = props.selectedFiles.some((file) => !file.canUpdate);
  const isApplying =
    affectReporters.isPending ||
    defineOutcome.isPending ||
    updateMembresDeportes.isPending ||
    updatePriorities.isPending;
  const isUpdateDisabled = isApplying || hasFrozenFiles;

  useEffect(() => {
    setReporterIds(shared.reporterIds);
    setPriorities(shared.priorities);
    setMembreDeporteIds(shared.membresDeportes.map(({ id }) => id));
    setOutcome(shared.outcome);
  }, [shared]);

  const changeReporters = useCallback(
    async (next: string[]) => {
      if (!hasSelection) return;

      const change = diff(reporterIds, next);
      const changedAffectations = props.selectedFiles
        .map((file) => {
          const formerReporterIds = file.reporters.map(({ id }) => id);
          return {
            formerReporterIds,
            nominationFileId: file.id,
            reporterIds: applyChange(formerReporterIds, {
              added: change.added.filter((id) => !isNonAffectableOn(file, id)),
              removed: change.removed,
            }),
          };
        })
        .filter(({ formerReporterIds, reporterIds }) => isChanged(formerReporterIds, reporterIds));
      const blockedBy = (reason: NonAffectableReason) =>
        blockedMembers(
          props.selectedFiles,
          change.added,
          members?.items ?? [],
          (file, memberId) => nonAffectableReasonOn(file, memberId) === reason,
        );
      const membresDeportes = blockedBy('DEPORTE');
      const excludingMembers = blockedBy('EXCLUDED_MAGISTRAT');
      if (membresDeportes.length > 0 || excludingMembers.length > 0) {
        const hasOtherPropositions = changedAffectations.length > 0;
        const { isConfirmed } = await waitForConfirmation({
          content: (
            <>
              {membresDeportes.length > 0 && <AffectedMembresDeportesNotice members={membresDeportes} />}
              {excludingMembers.length > 0 && <AffectedExcludingMembersNotice members={excludingMembers} />}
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

      setReporterIds(next);
      // the API refuses an empty affectation
      if (changedAffectations.length === 0) return;

      affectReporters.mutate(
        {
          affectations: changedAffectations.map(({ nominationFileId, reporterIds }) => ({
            nominationFileId,
            reporterIds,
          })),
          sessionId,
        },
        { onError: onFailure },
      );
    },
    [
      affectReporters,
      formatMessage,
      hasSelection,
      members,
      onFailure,
      props.selectedFiles,
      reporterIds,
      sessionId,
      waitForConfirmation,
    ],
  );

  const clearReporters = useCallback(() => {
    if (!hasSelection) return;

    setReporterIds([]);

    affectReporters.mutate(
      {
        affectations: props.selectedFiles.map((file) => ({ nominationFileId: file.id, reporterIds: [] })),
        sessionId,
      },
      { onError: onFailure },
    );
  }, [affectReporters, hasSelection, onFailure, props.selectedFiles, sessionId]);

  const changePriorities = useCallback(
    (next: PrioriteEnum[]) => {
      if (!hasSelection) return;

      const change = diff(priorities, next);
      setPriorities(next);

      updatePriorities.mutate(
        {
          items: props.selectedFiles.map((file) => ({
            nominationFileId: file.id,
            priorities: applyChange(file.priorities, change) as PrioriteEnum[],
          })),
          sessionId,
        },
        { onError: onFailure },
      );
    },
    [hasSelection, onFailure, priorities, props.selectedFiles, sessionId, updatePriorities],
  );

  const changeMembresDeportes = useCallback(
    async (next: string[]) => {
      if (!hasSelection) return;

      const change = diff(membreDeporteIds, next);
      const items = props.selectedFiles.map((file) => ({
        before: deporteIdsOf(file),
        memberIds: applyChange(deporteIdsOf(file), {
          added: change.added.filter((id) => !isNonDeportableOn(file, id)),
          removed: change.removed,
        }),
        nominationFileId: file.id,
      }));
      const reporters = blockedMembers(
        props.selectedFiles,
        change.added,
        members?.items ?? [],
        isNonDeportableOn,
      );
      if (reporters.length > 0) {
        const hasOtherPropositions = items.some(({ before, memberIds }) => isChanged(before, memberIds));
        const { isConfirmed } = await waitForConfirmation({
          content: (
            <>
              <ReportersDeportesNotice reporters={reporters} />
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
        { items: items.map(({ memberIds, nominationFileId }) => ({ memberIds, nominationFileId })) },
        { onError: onFailure },
      );
    },
    [
      formatMessage,
      hasSelection,
      members,
      onFailure,
      props.selectedFiles,
      updateMembresDeportes,
      membreDeporteIds,
      waitForConfirmation,
    ],
  );

  const chooseOutcome = useCallback(
    (value: string | null) => {
      if (!hasSelection) return;

      const next = value as NominationFileOutcomeEnum | null;
      if (next && outcomeRequiresComment(outcomes, next)) return setCommentedOutcome(next);

      setOutcome(next);
      defineOutcome.mutate(
        {
          items: props.selectedFiles.map((file) => ({
            comment: next ? (file.content.outcome?.comment ?? null) : null,
            nominationFileId: file.id,
          })),
          outcome: next,
        },
        { onError: onFailure },
      );
    },
    [defineOutcome, hasSelection, onFailure, outcomes, props.selectedFiles],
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
        <ReporterSelect
          available={availableReporters}
          disabled={isUpdateDisabled}
          excludedTitleByRapporteurId={excludedTitleByRapporteurId}
          onChange={changeReporters}
          onClear={clearReporters}
          value={reporterIds}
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
              items: props.selectedFiles.map((file) => ({ id: file.id, name: file.content.nomMagistrat })),
              sessionId,
            })
          }
          priority="secondary"
        >
          <FormattedMessage defaultMessage="Ajouter une observation" />
        </Button>
        {hasFrozenFiles && (
          <>
            <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
              <FormattedMessage defaultMessage="La sélection contient des propositions figées : seule une observation peut leur être ajoutée." />
            </p>
            <Button
              onClick={() =>
                props.onDeselect(props.selectedFiles.filter((file) => !file.canUpdate).map(({ id }) => id))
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
          files={props.selectedFiles}
          onClosed={() => setCommentedOutcome(null)}
          onConfirm={saveOutcomeComments}
          onDrop={() => setCommentedOutcome(null)}
          open
          outcome={commentedOutcome}
        />
      )}
    </div>
  );
}
