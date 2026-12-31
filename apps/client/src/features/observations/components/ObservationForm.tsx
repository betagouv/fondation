import { Input } from '@codegouvfr/react-dsfr/Input';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { ActivePropositions } from '../context/ObservationsModalContext';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useRequestFailure } from '@/shared/hooks/useRequestFailure';
import { RequiredLabel } from '@/shared/ui/required-label';
import { AttachmentFormatsHint, Upload } from '@/shared/ui/upload';
import { ATTACHMENT_FILE_TYPES } from '@/shared/ui/upload/file-types';
import { ValidationError } from '@/utils/validation-error';
import {
  useCreateObservationMutation,
  useCreateObservationsMutation,
  useListObservationsAttachments,
  useObservationsQuery,
  useObservedPropositionsQuery,
  useUpdateObservationMutation,
  type Observant,
  type Observation,
} from '@queries/observations.queries';

import { MagistratCombobox } from './MagistratCombobox';
import {
  ObservationAlreadyObservedStatus,
  ObservationBatchSummary,
  splitObservedPropositions,
} from './ObservationBatchSummary';
import { ObservationExistingAttachments } from './ObservationExistingAttachments';
import { ObservationLinkableAttachments } from './ObservationLinkableAttachments';

const observationFormSchema = z.object({
  dateReception: z.string().min(1, 'Champ obligatoire'),
  description: z.string().optional(),
  files: z.array(z.instanceof(File)).optional(),
  keptFileIds: z.array(z.string()).optional(),
  linkedAttachments: z
    .array(z.object({ fileId: z.string(), name: z.string(), observationId: z.string() }))
    .optional(),
  magistratId: z.string().min(1, 'Champ obligatoire'),
});

type FormSchema = z.infer<typeof observationFormSchema>;

/** an observation is edited on its own proposition only */
type ObservationTarget =
  | { kind: 'proposition'; observation?: Observation; propositionId: string }
  | { kind: 'propositions'; propositions: ActivePropositions['items'] };

export function ObservationForm({
  onFormStateChange,
  onPending,
  onSuccess,
  sessionId,
  target,
}: {
  onFormStateChange?: (state: { isDirty: boolean; isValid: boolean }) => void;
  onPending: (isPending: boolean) => unknown;
  onSuccess?: () => void;
  sessionId: string;
  target: ObservationTarget;
}) {
  const intl = useIntl();
  const { waitForConfirmation } = useConfirmModal();
  const [uploadKey, setUploadKey] = useState(0);
  const propositionId = target.kind === 'proposition' ? target.propositionId : undefined;
  const observation = target.kind === 'proposition' ? target.observation : undefined;
  const isEditing = !!observation;

  const {
    control,
    handleSubmit: handleFormSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isDirty, isValid },
  } = useForm<FormSchema>({
    defaultValues: {
      dateReception: observation?.dateReception?.split('T')[0] ?? '',
      description: observation?.description,
      files: [],
      keptFileIds: observation?.attachments.map(({ id }) => id) ?? [],
      linkedAttachments: [],
      magistratId: observation?.magistrat.id ?? '',
    },
    mode: 'onChange',
    resolver: zodResolver(observationFormSchema),
  });

  const [selectedMagistrat, setSelectedMagistrat] = useState<Observant | null>(null);

  const keptFileIds = watch('keptFileIds') ?? [];
  const attachments = observation?.attachments ?? [];
  const existingAttachments = attachments.filter(({ id }) => keptFileIds.includes(id));
  const attachmentsToDetach = attachments.filter(({ id }) => !keptFileIds.includes(id));
  const { data: listed } = useObservationsQuery({ propositionId, sessionId });

  const { data: observationsAttachments } = useListObservationsAttachments({
    excludeObservationId: observation?.id,
    magistratId: selectedMagistrat?.id,
    sessionId,
  });
  const observedPropositions = useObservedPropositionsQuery({
    magistratId: target.kind === 'propositions' ? selectedMagistrat?.id : undefined,
    sessionId,
  });
  const batch = splitObservedPropositions(
    target.kind === 'propositions' ? target.propositions : [],
    observedPropositions.data?.items ?? [],
  );
  // the API refuses the whole batch when one proposition is already observed: nothing goes before the list is known
  const batchBlocked =
    target.kind === 'propositions' && (!observedPropositions.isSuccess || batch.remaining.length === 0);

  const {
    mutate: createObservation,
    reset: resetCreateMutation,
    error: createError,
  } = useCreateObservationMutation();
  const {
    mutate: createObservations,
    reset: resetCreateBatchMutation,
    error: createBatchError,
  } = useCreateObservationsMutation();
  const {
    mutate: updateObservation,
    reset: resetUpdateMutation,
    error: updateError,
  } = useUpdateObservationMutation();
  const describeFailure = useRequestFailure();
  const error = createError ?? createBatchError ?? updateError;

  const files = watch('files') ?? [];

  useEffect(() => {
    if (observation) setSelectedMagistrat(observation.magistrat);
  }, [observation]);

  useEffect(() => {
    onFormStateChange?.({ isDirty, isValid: isValid && !batchBlocked });
    return () => onFormStateChange?.({ isDirty: false, isValid: false });
  }, [batchBlocked, isDirty, isValid, onFormStateChange]);

  const handleMagistratChange = (magistrat: Observant | null) => {
    setSelectedMagistrat(magistrat);
    setValue('magistratId', magistrat?.id ?? '', { shouldDirty: true, shouldValidate: true });
  };

  const handleRemoveExistingAttachment = (fileId: string) => {
    setValue(
      'keptFileIds',
      keptFileIds.filter((id) => id !== fileId),
      { shouldDirty: true, shouldValidate: true },
    );
  };

  const resetForm = () => {
    reset();
    setSelectedMagistrat(null);
    resetCreateMutation();
    resetCreateBatchMutation();
    resetUpdateMutation();
    setUploadKey((current) => current + 1);
  };

  // the audition of the observant goes away with their last observation of the transparence
  const confirmAuditionRemoval = async (magistratId: string) => {
    const removesAudition =
      !!observation?.audition &&
      observation.observantObservationsCount === 1 &&
      observation.magistrat.id !== magistratId;
    if (!removesAudition) return true;

    const { isConfirmed } = await waitForConfirmation({
      content: (
        <p className="font-bold">
          <FormattedMessage defaultMessage="Attention, une date d'audition a été saisie pour cet observant. C'est sa dernière observation dans cette transparence : changer d'observant entraîne la suppression de sa date d'audition. Cette action est irréversible." />
        </p>
      ),
      i18n: { confirm: intl.formatMessage({ defaultMessage: "Changer d'observant" }) },
      title: intl.formatMessage({ defaultMessage: "Changer l'observant" }),
    });
    return isConfirmed;
  };

  const onSubmit = async (data: FormSchema) => {
    if (batchBlocked) return;
    if (isEditing && !(await confirmAuditionRemoval(data.magistratId))) return;

    const fields = {
      dateReception: data.dateReception,
      description: data.description,
      files: data.files ?? [],
      linkedObservationsAttachments: (data.linkedAttachments ?? []).map(({ fileId, observationId }) => ({
        fileId,
        observationId,
      })),
      magistratId: data.magistratId,
      sessionId,
    };
    const callbacks = {
      onSettled() {
        onPending(false);
      },
      onSuccess: () => {
        resetForm();
        onSuccess?.();
      },
    };

    onPending(true);
    if (target.kind === 'propositions') {
      createObservations({ ...fields, propositionIds: batch.remaining.map(({ id }) => id) }, callbacks);
    } else if (target.observation) {
      updateObservation(
        {
          ...fields,
          detachFileIds: attachmentsToDetach.map(({ id }) => id),
          observationId: target.observation.id,
          propositionId: target.propositionId,
        },
        callbacks,
      );
    } else {
      createObservation({ ...fields, propositionId: target.propositionId }, callbacks);
    }
  };

  const linkedAttachments = watch('linkedAttachments') ?? [];
  const searchedAttachments = observationsAttachments?.items ?? [];
  const linkableAttachments = [
    ...searchedAttachments,
    ...linkedAttachments.filter(
      (linked) =>
        !searchedAttachments.some(
          (attachment) =>
            attachment.observationId === linked.observationId && attachment.fileId === linked.fileId,
        ),
    ),
  ];

  return (
    <form className="flex flex-col gap-6" id="observation-form" onSubmit={handleFormSubmit(onSubmit)}>
      {target.kind === 'propositions' && <ObservationBatchSummary remaining={batch.remaining} />}
      {error ? (
        <p className="fr-mb-0 text-(--text-default-error)" role="alert">
          {isEditing ? (
            <FormattedMessage defaultMessage="Erreur pendant la mise à jour." />
          ) : (
            <FormattedMessage defaultMessage="Erreur à la création." />
          )}{' '}
          {/* the API cannot tell which proposition of the batch: the list below the observant field, reloaded, names it */}
          {target.kind === 'propositions' && ValidationError.isConflict(error) ? (
            <FormattedMessage defaultMessage="Ce magistrat a reçu entre-temps une observation sur l'une des propositions : aucune observation n'a été créée. Cette proposition est indiquée sous le champ « Magistrat observant »." />
          ) : (
            (ValidationError.messageOf(error) ?? describeFailure(error))
          )}
        </p>
      ) : null}
      {/* one block, so the empty live region adds no gap below the field */}
      <div>
        <MagistratCombobox
          errorMessage={errors.magistratId?.message}
          hint={<FormattedMessage defaultMessage="Nom, prénom ou adresse email pro" />}
          label={<FormattedMessage defaultMessage="Magistrat observant" />}
          magistrat={selectedMagistrat}
          onChange={handleMagistratChange}
        />
        {target.kind === 'propositions' && (
          <ObservationAlreadyObservedStatus
            failure={observedPropositions.isError ? describeFailure(observedPropositions.error) : null}
            isRetrying={observedPropositions.isFetching}
            observant={selectedMagistrat}
            observed={batch.observed}
            onRetry={() => void observedPropositions.refetch()}
            remaining={batch.remaining}
          />
        )}
      </div>

      <Controller
        control={control}
        name="dateReception"
        render={({ field }) => (
          <Input
            classes={{ root: 'fr-mb-0' }}
            label={
              <RequiredLabel>
                <FormattedMessage defaultMessage="Date de réception" />
              </RequiredLabel>
            }
            nativeInputProps={{
              'aria-required': true,
              onChange: field.onChange,
              type: 'date',
              value: field.value,
            }}
            state={errors.dateReception ? 'error' : 'default'}
            stateRelatedMessage={errors.dateReception?.message}
          />
        )}
      />

      {isEditing && existingAttachments.length > 0 && (
        <ObservationExistingAttachments
          attachments={existingAttachments}
          detachedAttachments={attachmentsToDetach}
          onRemove={listed?.canManageAttachments ? handleRemoveExistingAttachment : undefined}
        />
      )}

      <Controller
        control={control}
        name="description"
        render={({ field }) => (
          <Input
            classes={{ root: 'fr-mb-0' }}
            hintText={intl.formatMessage({
              defaultMessage:
                "Renseignez ici les éléments que vous voulez partager aux membres sur l'historique de cet observant",
            })}
            label={<FormattedMessage defaultMessage="Historique observant" />}
            nativeTextAreaProps={{ onChange: field.onChange, value: field.value as string }}
            textArea
          />
        )}
      />

      <Controller
        control={control}
        name="files"
        render={({ field }) => (
          <div>
            <p className="fr-label fr-mb-2v">
              {isEditing ? (
                <FormattedMessage defaultMessage="Ajouter des fichiers" />
              ) : (
                <FormattedMessage defaultMessage="Pièces jointes" />
              )}
            </p>
            <Upload
              accept={ATTACHMENT_FILE_TYPES}
              hint={<AttachmentFormatsHint />}
              key={uploadKey}
              multiple
              onChange={field.onChange}
            />
          </div>
        )}
      />
      {files.length > 0 && (
        <div className="text-sm text-(--text-mention-grey)">
          <FormattedMessage
            defaultMessage={`{count, plural,
              one {{count} nouveau fichier sélectionné}
              other {{count} nouveaux fichiers sélectionnés}
            }`}
            values={{ count: files.length }}
          />
        </div>
      )}

      <Controller
        control={control}
        name="linkedAttachments"
        render={({ field }) => (
          <ObservationLinkableAttachments
            attachments={linkableAttachments}
            linked={field.value ?? []}
            onToggle={field.onChange}
          />
        )}
      />
    </form>
  );
}
