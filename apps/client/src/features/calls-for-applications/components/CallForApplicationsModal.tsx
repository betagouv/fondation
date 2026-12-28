import Button from '@codegouvfr/react-dsfr/Button';
import Checkbox from '@codegouvfr/react-dsfr/Checkbox';
import Input from '@codegouvfr/react-dsfr/Input';
import Select from '@codegouvfr/react-dsfr/Select';
import { useId, useState, type FormEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { AlertBanner } from '@/shared/ui/alert-banner';
import { LoadFailure } from '@/shared/ui/load-failure';
import { Modal } from '@/shared/ui/modal';
import { RequiredLabel } from '@/shared/ui/required-label';
import { useToasts } from '@/shared/ui/toast';
import { dateOnlyToIso } from '@/utils/date-only.util';
import { ValidationError } from '@/utils/validation-error';
import type { CreateCallForApplicationsDto, FoundCallForApplicationsFormDto } from '@api/types';
import {
  type CallForApplications,
  useCallForApplicationsFormQuery,
  useCreateCallForApplicationsMutation,
  useUpdateCallForApplicationsMutation,
} from '@queries/calls-for-applications.queries';

import { TargetJuridictionsPicker } from './TargetJuridictionsPicker';
import { type DraftPost, sortedPosts, TargetPositionsPicker } from './TargetPositionsPicker';

type JuridictionGroup = FoundCallForApplicationsFormDto['targetJuridictionTypes'][number];
type SavedJuridictions = CallForApplications['targetJuridictions'];
type JuridictionType = JuridictionGroup['type']['id'];
/** the types of juridictions checked for a specific call stay in the draft only: the API reads them from the juridictions */
type Draft = Omit<Partial<CreateCallForApplicationsDto>, 'targetPositions'> & {
  checkedJuridictionTypes?: JuridictionType[];
  targetPositions?: DraftPost[];
};
type DateField = 'deadline' | 'publishedOn';

/** a juridiction removed from the referential since the call targeted it is no longer offered but stays shown */
function juridictionGroupsOf(
  form: FoundCallForApplicationsFormDto,
  savedJuridictions: SavedJuridictions,
): JuridictionGroup[] {
  return form.targetJuridictionTypes.map((group) => ({
    ...group,
    juridictions: [
      ...group.juridictions,
      ...savedJuridictions.filter(
        (saved) => saved.type === group.type.id && !group.juridictions.some(({ id }) => id === saved.id),
      ),
    ],
  }));
}

/** the types of an edited call are those of its juridictions */
function checkedTypesOf(draft: Draft, groups: readonly JuridictionGroup[]): JuridictionType[] {
  return (
    draft.checkedJuridictionTypes ??
    groups
      .filter(({ juridictions }) => juridictions.some(({ id }) => draft.targetJuridictions?.includes(id)))
      .map(({ type }) => type.id)
  );
}

function isEmptyGroup(draft: Draft, group: JuridictionGroup): boolean {
  return !group.juridictions.some(({ id }) => draft.targetJuridictions?.includes(id));
}

/** a new general call targets the heads of both types of juridictions, in the order of the form whatever the order of the clicks */
function generalCallTypesOf(draft: Draft, form: FoundCallForApplicationsFormDto): JuridictionType[] {
  const ids = form.generalCallHeads.map(({ id }) => id);
  return draft.targetJuridictionTypes ? ids.filter((id) => draft.targetJuridictionTypes?.includes(id)) : ids;
}

/** null while the type is missing or nothing is picked as the target its type requires (a juridiction in each type checked) */
function completeOf(
  draft: Draft,
  form: FoundCallForApplicationsFormDto | undefined,
  savedJuridictions: SavedJuridictions,
): CreateCallForApplicationsDto | null {
  const { type } = draft;
  if (!type || !form) return null;

  const pick = form.types.find((option) => option.type.id === type)?.targetPick;
  // in the order of the form whatever the order of the clicks
  const targetPositions =
    pick === 'POSITIONS'
      ? sortedPosts(draft.targetPositions ?? [], form.targetPositions).map(
          ({ key: _, label: __, ...post }) => ({
            ...post,
            precision: post.precision?.trim() || null,
          }),
        )
      : [];
  const groups = juridictionGroupsOf(form, savedJuridictions);
  const checked = pick === 'JURIDICTIONS' ? checkedTypesOf(draft, groups) : [];
  // the juridictions of a type unchecked stay in the draft for a type checked again by mistake
  const isOfCheckedType = (id: string) =>
    groups.some(
      (group) =>
        checked.includes(group.type.id) && group.juridictions.some((juridiction) => juridiction.id === id),
    );
  // sorted so that a juridiction unchecked then checked again does not count as a change
  const targetJuridictions =
    pick === 'JURIDICTIONS' ? (draft.targetJuridictions ?? []).filter(isOfCheckedType).toSorted() : [];
  const targetJuridictionTypes = pick === 'JURIDICTION_TYPES' ? generalCallTypesOf(draft, form) : [];
  if (pick === 'JURIDICTION_TYPES' && targetJuridictionTypes.length === 0) return null;
  if (pick === 'POSITIONS' && targetPositions.length === 0) return null;
  if (pick === 'JURIDICTIONS' && targetJuridictions.length === 0) return null;
  if (groups.some((group) => checked.includes(group.type.id) && isEmptyGroup(draft, group))) return null;
  const guidelinesAdaptations = targetJuridictions.filter((id) => draft.guidelinesAdaptations?.includes(id));

  return {
    comment: draft.comment?.trim() || null,
    deadline: draft.deadline || null,
    guidelinesAdaptations,
    publishedOn: draft.publishedOn || null,
    targetJuridictions,
    targetJuridictionTypes,
    targetPositions,
    type,
  };
}

function TargetJuridictionsFields(props: {
  draft: Draft;
  form: FoundCallForApplicationsFormDto;
  onChange: (changes: Draft) => void;
  savedJuridictions: SavedJuridictions;
}) {
  const { draft, onChange } = props;
  const groups = juridictionGroupsOf(props.form, props.savedJuridictions);
  const checkedJuridictions = draft.targetJuridictions ?? [];
  const checkedTypes = checkedTypesOf(draft, groups);

  return (
    <>
      <Checkbox
        className="fr-mb-0"
        legend={
          <RequiredLabel>
            <span className="font-bold">
              <FormattedMessage defaultMessage="Types de juridictions cibles" />
            </span>
          </RequiredLabel>
        }
        options={groups.map((group) => ({
          label: group.type.label,
          nativeInputProps: {
            checked: checkedTypes.includes(group.type.id),
            onChange: (event) =>
              onChange({
                checkedJuridictionTypes: event.target.checked
                  ? [...checkedTypes, group.type.id]
                  : checkedTypes.filter((id) => id !== group.type.id),
              }),
            value: group.type.id,
          },
        }))}
        orientation="horizontal"
      />
      {groups
        .filter(({ type }) => checkedTypes.includes(type.id))
        .map((group) => (
          <TargetJuridictionsPicker
            guidelinesAdaptations={draft.guidelinesAdaptations ?? []}
            checked={checkedJuridictions}
            juridictionGroup={group}
            isEmpty={isEmptyGroup(draft, group)}
            key={group.type.id}
            onGuidelinesAdaptationsChange={(guidelinesAdaptations) =>
              onChange({ checkedJuridictionTypes: checkedTypes, guidelinesAdaptations })
            }
            onChange={(targetJuridictions) =>
              onChange({ checkedJuridictionTypes: checkedTypes, targetJuridictions })
            }
          />
        ))}
    </>
  );
}

function GeneralCallHeadsFields(props: {
  draft: Draft;
  form: FoundCallForApplicationsFormDto;
  onChange: (changes: Draft) => void;
}) {
  const checked = generalCallTypesOf(props.draft, props.form);

  return (
    <Checkbox
      className="fr-mb-0"
      legend={
        <RequiredLabel>
          <span className="font-bold">
            <FormattedMessage defaultMessage="Postes cibles" />
          </span>
        </RequiredLabel>
      }
      options={props.form.generalCallHeads.map(({ id, label }) => ({
        label,
        nativeInputProps: {
          checked: checked.includes(id),
          onChange: (event) =>
            props.onChange({
              targetJuridictionTypes: event.target.checked
                ? [...checked, id]
                : checked.filter((type) => type !== id),
            }),
          value: id,
        },
      }))}
      orientation="horizontal"
    />
  );
}

function CallForApplicationsFields(props: {
  canChangeType: boolean;
  draft: Draft;
  discardsText: boolean;
  form: FoundCallForApplicationsFormDto;
  /** the document of the call prints its dates and its precisions */
  metadataRequired: boolean;
  onChange: (changes: Draft) => void;
  savedJuridictions: CallForApplications['targetJuridictions'];
  typeChangeRefusal: string | null;
}) {
  const { formatMessage } = useIntl();
  const { draft, form, onChange } = props;
  const type = form.types.find((option) => option.type.id === draft.type);
  const dateInput = (field: DateField) => ({
    max: form.dateRange.max,
    min: form.dateRange.min,
    onChange: (event: { target: { value: string } }) => onChange({ [field]: event.target.value }),
    required: props.metadataRequired,
    type: 'date' as const,
    value: draft[field] ?? '',
  });

  return (
    <>
      <fieldset className="fr-m-0 fr-p-0 border-0">
        <legend className="fr-mb-2v fr-text--md mx-0 px-0 pb-0 font-bold text-(--text-label-grey)">
          <FormattedMessage defaultMessage="Période de candidature" />
        </legend>
        <div className="grid gap-x-6 gap-y-8 md:grid-cols-2">
          <Input
            className="fr-mb-0"
            label={
              <>
                <FormattedMessage defaultMessage="Date de publication" />
                {props.metadataRequired && <RequiredLabel />}
              </>
            }
            nativeInputProps={dateInput('publishedOn')}
          />
          <Input
            className="fr-mb-0"
            label={
              <>
                <FormattedMessage defaultMessage="Date limite" />
                {props.metadataRequired && <RequiredLabel />}
              </>
            }
            nativeInputProps={{ ...dateInput('deadline'), min: draft.publishedOn || form.dateRange.min }}
          />
        </div>
      </fieldset>
      <div className="grid gap-x-6 gap-y-8 md:grid-cols-2">
        <div>
          <Select
            className="fr-mb-0"
            disabled={!props.canChangeType}
            hint={type?.scope}
            label={
              <RequiredLabel>
                <span className="font-bold">
                  <FormattedMessage defaultMessage="Type d'appel" />
                </span>
              </RequiredLabel>
            }
            nativeSelectProps={{
              onChange: (event) =>
                onChange({
                  type: form.types.find((option) => option.type.id === event.target.value)?.type.id,
                }),
              required: true,
              value: draft.type ?? '',
            }}
            state={props.canChangeType ? 'default' : 'info'}
            stateRelatedMessage={props.typeChangeRefusal}
          >
            <option disabled hidden value="">
              {formatMessage({ defaultMessage: 'Sélectionner' })}
            </option>
            {form.types.map(({ type: { id, label } }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
          {props.discardsText && (
            <AlertBanner
              className="fr-mt-2v p-3"
              message={
                <FormattedMessage defaultMessage="Le texte réécrit du document sera remplacé par le texte généré pour ce type" />
              }
              tone="warning"
            />
          )}
        </div>
      </div>
      {type?.targetPick === 'JURIDICTION_TYPES' && (
        <GeneralCallHeadsFields draft={draft} form={form} onChange={onChange} />
      )}
      {type?.targetPick === 'JURIDICTIONS' && (
        <TargetJuridictionsFields
          draft={draft}
          form={form}
          onChange={onChange}
          savedJuridictions={props.savedJuridictions}
        />
      )}
      {type?.targetPick === 'POSITIONS' && (
        <TargetPositionsPicker
          form={form}
          onChange={(targetPositions) => onChange({ targetPositions })}
          posts={draft.targetPositions ?? []}
          precisionRequired={props.metadataRequired}
        />
      )}
      <Input
        className="fr-mb-0"
        label={
          <span className="font-bold">
            <FormattedMessage defaultMessage="Commentaire" />
          </span>
        }
        nativeTextAreaProps={{
          maxLength: form.commentMaxLength,
          onChange: (event) => onChange({ comment: event.target.value }),
          rows: 4,
          value: draft.comment ?? '',
        }}
        textArea
      />
    </>
  );
}

function draftOf(call: CallForApplications): Draft {
  return {
    comment: call.comment ?? '',
    deadline: dateOnlyToIso(call.deadline) ?? '',
    guidelinesAdaptations: call.guidelinesAdaptations.map(({ id }) => id),
    publishedOn: dateOnlyToIso(call.publishedOn) ?? '',
    targetJuridictions: call.targetJuridictions.map(({ id }) => id),
    // a call of another type has none: a general call picked instead starts with both checked
    targetJuridictionTypes:
      call.targetJuridictionTypes.length > 0 ? call.targetJuridictionTypes.map(({ id }) => id) : undefined,
    targetPositions: call.targetPositions.map((post) => ({
      adaptsGuidelines: post.adaptsGuidelines,
      chamber: post.chamber?.id ?? null,
      id: post.id,
      key: post.id,
      label: post.label,
      position: post.position.id,
      precision: post.precision,
      profiled: post.profiled,
      profiledPostId: post.profiledPostId,
    })),
    type: call.type.id,
  };
}

/** creates a call, or updates the one given: every field is then replaced, without going back */
export function CallForApplicationsModal(props: {
  edited: CallForApplications | null;
  onClose: () => void;
  onClosed: () => void;
  open: boolean;
}) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const formId = useId();
  const form = useCallForApplicationsFormQuery();
  const create = useCreateCallForApplicationsMutation();
  const update = useUpdateCallForApplicationsMutation();
  const saving = props.edited ? update : create;
  const [draft, setDraft] = useState<Draft | null>(null);
  const initial: Draft = props.edited ? draftOf(props.edited) : {};
  const canChangeType = props.edited?.canChangeType ?? true;
  // a call published or applied to while the modal stayed open keeps its type: the one picked goes, the other inputs stay
  const shown = canChangeType ? (draft ?? initial) : { ...(draft ?? initial), type: initial.type };
  const savedJuridictions = props.edited?.targetJuridictions ?? [];
  const complete = completeOf(shown, form.data, savedJuridictions);
  // nothing to save while the form still holds the values saved
  const isUnchanged =
    !!props.edited &&
    JSON.stringify(complete) === JSON.stringify(completeOf(initial, form.data, savedJuridictions));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!complete) return;

    const onSuccess = () => {
      toasts.success({
        title: props.edited
          ? formatMessage({ defaultMessage: "L'appel à candidatures a été modifié" })
          : formatMessage({ defaultMessage: "L'appel à candidatures a été créé" }),
      });
      props.onClose();
    };
    if (props.edited) update.mutate({ body: complete, callId: props.edited.id }, { onSuccess });
    else create.mutate(complete, { onSuccess });
  };
  const refusal = ValidationError.messageOf(saving.error);

  return (
    <Modal
      actions={
        <>
          {(refusal || ValidationError.isOtherFailure(saving.error)) && (
            <p className="fr-error-text fr-mt-0 mr-auto" role="alert">
              {refusal ??
                (props.edited ? (
                  <FormattedMessage defaultMessage="La modification a échoué, réessayez" />
                ) : (
                  <FormattedMessage defaultMessage="La création a échoué, réessayez" />
                ))}
            </p>
          )}
          <Button onClick={props.onClose} priority="secondary" type="button">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
          <Button
            disabled={saving.isPending || !complete || isUnchanged}
            nativeButtonProps={{ form: formId }}
            type="submit"
          >
            {props.edited ? (
              <FormattedMessage defaultMessage="Enregistrer les modifications" />
            ) : (
              <FormattedMessage defaultMessage="Créer l'appel à candidatures" />
            )}
          </Button>
        </>
      }
      // a click beside the form would lose what is typed
      closeOnBackdrop={false}
      fixedHeight
      onClose={props.onClose}
      onClosed={props.onClosed}
      open={props.open}
      size="large"
      title={
        props.edited
          ? formatMessage({ defaultMessage: "Modifier l'appel à candidatures" })
          : formatMessage({ defaultMessage: 'Créer un appel à candidatures' })
      }
    >
      {form.data ? (
        <form className="fr-mt-6v flex flex-col gap-8" id={formId} onSubmit={submit}>
          {props.edited && (
            <p className="fr-mb-0">
              <FormattedMessage defaultMessage="Les valeurs actuelles seront remplacées sans être conservées" />
            </p>
          )}
          <CallForApplicationsFields
            canChangeType={canChangeType}
            discardsText={!!props.edited?.document?.typeChangeDiscardsText && shown.type !== initial.type}
            draft={shown}
            form={form.data}
            metadataRequired={props.edited?.documentMetadataRequired ?? false}
            onChange={(changes) => setDraft({ ...shown, ...changes })}
            savedJuridictions={savedJuridictions}
            typeChangeRefusal={props.edited?.typeChangeRefusal ?? null}
          />
        </form>
      ) : form.isError ? (
        <div className="fr-mt-6v">
          <LoadFailure
            isRetrying={form.isFetching}
            message={<FormattedMessage defaultMessage="Le formulaire n'a pas pu être chargé" />}
            onRetry={() => void form.refetch()}
          />
        </div>
      ) : null}
    </Modal>
  );
}
