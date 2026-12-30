import ButtonsGroup from '@codegouvfr/react-dsfr/ButtonsGroup';
import Input from '@codegouvfr/react-dsfr/Input';
import Select from '@codegouvfr/react-dsfr/Select';
import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { format } from 'date-fns';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FormattedMessage } from 'react-intl';
import { useNavigate } from 'react-router';
import z from 'zod';

import { AbsentMembreSelector } from '@/features/documents/components/AbsentMembreSelector';
import { PresidentDeSeanceSelector } from '@/features/documents/components/PresidentDeSeanceSelector';
import { RepresentantDsjSelector } from '@/features/documents/components/RepresentantDsjSelector';
import { useNoticeDeRestitution } from '@/features/documents/context/notice-de-restitution.context';
import { RequiredLabel } from '@/shared/ui/required-label';
import { ToggleSwitch } from '@/shared/ui/toggle-switch';
import { dateOnlyToIso } from '@/utils/date-only.util';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { membreFullName } from '@/utils/user.utils';
import {
  useDetailsOrdreDuJourMetadataQuery,
  useListSecretairesDeSeanceQuery,
} from '@queries/ordre-du-jour.queries';

const MetadataSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide'),
  hasRenunciation: z.boolean(),
  membreIds: z.array(z.string()),
  presidentDeSeanceId: z.uuid('Veuillez sélectionner un président'),
  representantDsjId: z.string().min(1, 'Veuillez sélectionner un représentant DSJ'),
  secretaireDeSeanceId: z.uuid('Veuillez sélectionner un secrétaire'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Format HH:MM requis'),
});

export function NoticeDeRestitutionMetadataStep(props: { className?: string }) {
  const { isDisabled, recordedMembreIds, setMetadata, state } = useNoticeDeRestitution();
  const navigate = useNavigate();

  const { data: secretairesDeSeanceData, isFetching: isFetchingSecretairesDeSeance } =
    useListSecretairesDeSeanceQuery();
  const { data: ordreDuJour } = useDetailsOrdreDuJourMetadataQuery({
    ordreDuJourId: Object.keys(state.ordresDuJour)[0],
  });

  const secretairesDeSeance = secretairesDeSeanceData?.items ?? [];

  const defaultDate = dateOnlyToIso(state.date) ?? format(new Date(), 'yyyy-MM-dd');
  const defaultTime = state.time
    ? `${String(state.time.hours).padStart(2, '0')}:${String(state.time.minutes).padStart(2, '0')}`
    : '';

  const {
    control,
    handleSubmit,
    getValues,
    setValues,
    formState: { errors, isValid, dirtyFields },
  } = useForm({
    mode: 'all',
    resolver: zodResolver(MetadataSchema),
    defaultValues: {
      date: defaultDate,
      hasRenunciation: state.hasRenunciation,
      membreIds: state.absentMembreIds,
      presidentDeSeanceId: state.presidentDeSeanceId ?? '',
      representantDsjId: state.representantDsjId ?? '',
      secretaireDeSeanceId: state.secretaireDeSeanceId ?? '',
      time: defaultTime,
    },
  });

  useEffect(() => {
    if (getValues('secretaireDeSeanceId')) return;

    const secretaireDeSeance = secretairesDeSeanceData?.items.find(
      (m) => m.fonctionAuCsm === 'SECRETAIRE_GENERAL',
    );
    if (!secretaireDeSeance) return;

    setValues((form) => ({ ...form, secretaireDeSeanceId: secretaireDeSeance.id }), {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  }, [secretairesDeSeanceData, getValues, setValues]);

  useEffect(() => {
    if (!Object.keys(state.ordresDuJour).length) {
      navigate(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_A_RESTITUER);
    }
  }, [state.ordresDuJour, navigate]);

  useEffect(() => {
    const shouldDefineDate = !dirtyFields.date && ordreDuJour?.sessionMeetingDate;
    const shouldDefinePresidentDeSeance =
      !dirtyFields.presidentDeSeanceId && ordreDuJour?.presidentDeSeanceId;

    if (!shouldDefinePresidentDeSeance && !shouldDefineDate) {
      return;
    }

    setValues(
      (form) => ({
        ...form,
        date: ordreDuJour?.sessionMeetingDate ? dateOnlyToIso(ordreDuJour.sessionMeetingDate) : form.date,
        presidentDeSeanceId: ordreDuJour?.presidentDeSeanceId ?? form.presidentDeSeanceId,
      }),
      { shouldDirty: true, shouldTouch: true, shouldValidate: true },
    );
  }, [dirtyFields, ordreDuJour, setValues]);

  const onSubmit = handleSubmit((values) => {
    const [year, month, day] = values.date.split('-').map(Number) as [number, number, number];
    const [hours, minutes] = values.time.split(':').map(Number) as [number, number];

    setMetadata({
      absentMembreIds: values.membreIds,
      date: { year, month, day },
      hasRenunciation: values.hasRenunciation,
      presidentDeSeanceId: values.presidentDeSeanceId,
      representantDsjId: values.representantDsjId,
      secretaireDeSeanceId: values.secretaireDeSeanceId,
      time: { hours, minutes },
    });
  });

  return (
    <form onSubmit={onSubmit} className={clsx('mx-auto max-w-2xl', props.className)}>
      <Controller
        name="date"
        control={control}
        render={({ field }) => (
          <Input
            disabled={isDisabled}
            label={<RequiredLabel>Date de la séance</RequiredLabel>}
            nativeInputProps={{ type: 'date', ...field }}
            state={errors.date ? 'error' : 'default'}
            stateRelatedMessage={errors.date?.message}
          />
        )}
      />
      <Controller
        name="time"
        control={control}
        render={({ field }) => (
          <Input
            label={<RequiredLabel>Heure de la séance</RequiredLabel>}
            nativeInputProps={{ type: 'time', ...field }}
            disabled={isDisabled}
            state={errors.time ? 'error' : 'default'}
            stateRelatedMessage={errors.time?.message}
          />
        )}
      />

      <PresidentDeSeanceSelector
        // oxlint-disable-next-line typescript/no-explicit-any
        control={control as any}
        formation={state.formation ?? undefined}
        includeIds={recordedMembreIds}
        name="presidentDeSeanceId"
      />

      <Controller
        control={control}
        name="secretaireDeSeanceId"
        render={({ field }) => (
          <Select
            disabled={isDisabled || isFetchingSecretairesDeSeance}
            label={<RequiredLabel>Secrétaire de séance</RequiredLabel>}
            nativeSelectProps={{
              value: field.value,
              onChange: (e) => field.onChange(e.target.value),
            }}
            state={errors.secretaireDeSeanceId ? 'error' : 'default'}
            stateRelatedMessage={errors.secretaireDeSeanceId?.message}
          >
            <option value="" disabled>
              Sélectionner le secrétaire général
            </option>
            {secretairesDeSeance.map((s) => (
              <option key={s.id} value={s.id}>
                {membreFullName(s)}
              </option>
            ))}
          </Select>
        )}
      />

      <AbsentMembreSelector
        formation={state.formation}
        // oxlint-disable-next-line typescript/no-explicit-any
        control={control as any}
        includeIds={recordedMembreIds}
        name="membreIds"
      />

      <RepresentantDsjSelector
        label={
          <RequiredLabel>
            <FormattedMessage defaultMessage="Représentant DSJ" />
          </RequiredLabel>
        }
        // oxlint-disable-next-line typescript/no-explicit-any
        control={control as any}
        name="representantDsjId"
      />

      <Controller
        control={control}
        name="hasRenunciation"
        render={({ field }) => (
          <ToggleSwitch
            label={
              <FormattedMessage defaultMessage="Renonciation du ministère au délai de convocation de huit jours" />
            }
            checked={field.value}
            onChange={field.onChange}
            name={field.name}
            disabled={field.disabled}
          />
        )}
      />

      <ButtonsGroup
        className="fr-mt-6v"
        alignment="right"
        inlineLayoutWhen="md and up"
        buttons={[
          {
            children: 'Annuler',
            priority: 'secondary',
            onClick: () => navigate(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_A_RESTITUER),
            type: 'button',
          },
          {
            type: 'submit',
            children: 'Suivant',
            disabled: !isValid || isDisabled,
          },
        ]}
      />
    </form>
  );
}
