import ButtonsGroup from '@codegouvfr/react-dsfr/ButtonsGroup';
import Input from '@codegouvfr/react-dsfr/Input';
import Select from '@codegouvfr/react-dsfr/Select';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { useCallback, useEffect, useMemo, type ChangeEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';
import { useLocation } from 'react-router';
import z from 'zod';

import { AbsentMemberSelector } from '@/features/documents/components/AbsentMemberSelector';
import { JusticeContactSelector } from '@/features/documents/components/JusticeContactSelector';
import { PresidentDeSeanceSelector } from '@/features/documents/components/PresidentDeSeanceSelector';
import { useOfficialReport } from '@/features/documents/context/OfficialReportContext';
import { FormationEnumMessages } from '@/shared/enums/formation.enum';
import { RequiredLabel } from '@/shared/ui/required-label';
import { ToggleSwitch } from '@/shared/ui/toggle-switch';
import { dateOnlyCodec, dateOnlyToIso, formatDateOnly } from '@/utils/date-only.util';
import { normalizeSessionName } from '@/utils/session.utils';
import { capitalize } from '@/utils/string.utils';
import { formTimeOnlyCodec, timeOnlyToDate, timeOnlyToString } from '@/utils/time-only.util';
import { memberFullName, toInitials } from '@/utils/user.utils';
import {
  useListOrdresDuJourForNewOfficialReportQuery,
  useListSecretairesDeSeanceQuery,
} from '@queries/ordre-du-jour.queries';

const OfficialReportMetadataSchema = z
  .object({
    hasRenunciation: z.boolean(),
    justiceContactId: z.string().nonempty('Veuillez sélectionner un représentant DSJ'),
    memberIds: z.array(z.uuid()),
    ordreDuJourId: z.string().nonempty('Veuillez sélectionner un ordre du jour'),
    presidentDeSeanceId: z.uuid('Veuillez sélectionner un président'),
    secretaireDeSeanceId: z.uuid('Veuillez sélectionner un secrétaire'),
    sessionMeetingDate: dateOnlyCodec,
    sessionMeetingEndingTime: formTimeOnlyCodec,
    sessionMeetingStartingTime: formTimeOnlyCodec,
  })
  .superRefine(({ sessionMeetingStartingTime, sessionMeetingEndingTime }, ctx) => {
    const start = timeOnlyToDate(sessionMeetingStartingTime);
    if (!start) {
      ctx.issues.push({
        path: ['sessionMeetingStartingTime'],
        code: 'invalid_type',
        expected: 'string',
        input: sessionMeetingStartingTime,
      });
    }

    const end = timeOnlyToDate(sessionMeetingEndingTime);
    if (!end) {
      ctx.issues.push({
        path: ['sessionMeetingEndingTime'],
        code: 'invalid_type',
        expected: 'string',
        input: sessionMeetingEndingTime,
      });
    }

    if (start && end && start.getTime() > end.getTime()) {
      ctx.issues.push({
        path: ['sessionMeetingStartingTime'],
        code: 'custom',
        input: sessionMeetingStartingTime,
        message: `L'heure de début doit être avant l'heure de fin`,
      });
      ctx.issues.push({
        path: ['sessionMeetingEndingTime'],
        code: 'custom',
        input: sessionMeetingEndingTime,
        message: `L'heure de fin doit être après l'heure de début`,
      });
    }
  });

export function OfficialReportForm() {
  const {
    cancel,
    changedSinceValidation,
    officialReportId,
    recordedMemberIds,
    report: metadata,
    session,
    submit,
  } = useOfficialReport();
  const { formatMessage } = useIntl();
  const { state } = useLocation();
  const requestedOrdreDuJourId: string | null =
    typeof state?.ordreDuJourId === 'string' ? state.ordreDuJourId : null;

  const { data: secretairesDeSeanceData, isFetching: isFetchingSecretairesDeSeance } =
    useListSecretairesDeSeanceQuery();

  const { data: ordresDuJour, isFetchedAfterMount: areOrdresDuJourFresh } =
    useListOrdresDuJourForNewOfficialReportQuery({
      sessionId: session.id,
      ignoreOfficialReportId: officialReportId ?? undefined,
    });

  const secretairesDeSeance = useMemo(() => secretairesDeSeanceData?.items ?? [], [secretairesDeSeanceData]);
  const isRequestedOrdreDuJourListed =
    ordresDuJour?.items.some(({ id }) => id === requestedOrdreDuJourId) ?? false;
  // the table's button names the ordre du jour: it stays chosen unless the fresh list no longer offers it
  const lockedOrdreDuJourId =
    !officialReportId && (!areOrdresDuJourFresh || isRequestedOrdreDuJourListed)
      ? requestedOrdreDuJourId
      : null;

  const defaultValues = useMemo(
    () => ({
      hasRenunciation: metadata?.hasRenunciation ?? true,
      justiceContactId: metadata?.justiceContactId ?? '',
      memberIds: metadata?.memberIds ?? ([] as string[]),
      ordreDuJourId: metadata?.ordreDuJourId ?? '',
      presidentDeSeanceId: metadata?.presidentDeSeanceId ?? '',
      secretaireDeSeanceId: metadata?.secretaireDeSeanceId ?? '',
      sessionMeetingDate: dateOnlyToIso(metadata?.sessionMeetingDate) ?? format(new Date(), 'yyyy-MM-dd'),
      sessionMeetingEndingTime: metadata?.sessionMeetingEndingTime
        ? (timeOnlyToString(metadata.sessionMeetingEndingTime, 'HH:mm') ?? '')
        : '',
      sessionMeetingStartingTime: metadata?.sessionMeetingStartingTime
        ? (timeOnlyToString(metadata.sessionMeetingStartingTime, 'HH:mm') ?? '')
        : '',
    }),
    [metadata],
  );

  const {
    control,
    getValues,
    setValue,
    setValues,
    handleSubmit,
    subscribe,
    formState: { errors, isDirty, isValid, dirtyFields },
  } = useForm({
    mode: 'all',
    defaultValues,
    resolver: zodResolver(OfficialReportMetadataSchema),
  });

  useEffect(() => {
    if (!secretairesDeSeance.length || dirtyFields.secretaireDeSeanceId || metadata?.secretaireDeSeanceId)
      return;

    const secretaireDeSeance = secretairesDeSeance.find((m) => m.fonctionAuCsm === 'SECRETAIRE_GENERAL');
    if (secretaireDeSeance) {
      setValue('secretaireDeSeanceId', secretaireDeSeance.id, {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true,
      });
    }
  }, [secretairesDeSeance, metadata, dirtyFields, setValue]);

  useEffect(() => {
    const unsubscribe = subscribe({
      name: 'ordreDuJourId',
      formState: { values: true, dirtyFields: true },
      callback: (state) => {
        // setValues below notifies without a name, which reaches this subscription too
        if (state.name !== 'ordreDuJourId') return;

        const ordreDuJour = (ordresDuJour?.items ?? []).find(
          (ordreDuJour) => ordreDuJour.id === state.values.ordreDuJourId,
        );
        if (!ordreDuJour) return;

        const plan = ordreDuJour.presentationPlan;
        const startTime = plan?.startTime ? formTimeOnlyCodec.encode(plan.startTime) : '';
        const endTime = plan?.endTime ? formTimeOnlyCodec.encode(plan.endTime) : '';

        // only the fields the ordre du jour fills: validating the others flags them before the user gets to them
        setValues(
          {
            ...(ordreDuJour.presidentDeSeance.id
              ? { presidentDeSeanceId: ordreDuJour.presidentDeSeance.id }
              : {}),
            ...(plan && !plan.hasRenunciation ? { hasRenunciation: false } : {}),
            ...(plan?.justiceContactId ? { justiceContactId: plan.justiceContactId } : {}),
            ...(plan?.absentMembers ? { memberIds: [...plan.absentMembers] } : {}),
            ...(plan?.secretaireDeSeanceId ? { secretaireDeSeanceId: plan.secretaireDeSeanceId } : {}),
            sessionMeetingDate: dateOnlyToIso(plan?.date ?? ordreDuJour.sessionMeetingDate),
            ...(endTime ? { sessionMeetingEndingTime: endTime } : {}),
            ...(startTime ? { sessionMeetingStartingTime: startTime } : {}),
          },
          { shouldDirty: true, shouldTouch: true, shouldValidate: true },
        );
      },
    });

    return unsubscribe;
  }, [subscribe, setValues, ordresDuJour]);

  // a cached list can predate the notice and the selection is never redone once the fresh one arrives
  useEffect(() => {
    if (!areOrdresDuJourFresh || !lockedOrdreDuJourId || getValues('ordreDuJourId')) return;

    setValue('ordreDuJourId', lockedOrdreDuJourId, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  }, [areOrdresDuJourFresh, getValues, lockedOrdreDuJourId, setValue]);

  // a failed creation refreshes the list: an ordre du jour that got its report meanwhile must be chosen again
  useEffect(() => {
    if (officialReportId || !areOrdresDuJourFresh) return;

    const ordreDuJourId = getValues('ordreDuJourId');
    if (ordreDuJourId && !ordresDuJour?.items.some(({ id }) => id === ordreDuJourId)) {
      setValue('ordreDuJourId', '', { shouldValidate: true });
    }
  }, [ordresDuJour, areOrdresDuJourFresh, getValues, officialReportId, setValue]);

  const onOrdreDuJourSelected = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      const ordreDuJourId: string = event.currentTarget.value;
      if (!ordreDuJourId) return;

      setValue('ordreDuJourId', ordreDuJourId, {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true,
      });
    },
    [setValue],
  );

  return (
    <form onSubmit={handleSubmit(submit)} className="mx-auto max-w-2xl">
      <Controller
        name="ordreDuJourId"
        control={control}
        render={({ field }) => (
          <Select
            disabled={
              Boolean(officialReportId) ||
              lockedOrdreDuJourId !== null ||
              (ordresDuJour?.items ?? []).length === 0
            }
            hint={
              field.value === lockedOrdreDuJourId ? (
                <FormattedMessage defaultMessage="Choisi depuis le tableau de la documentation" />
              ) : undefined
            }
            label={
              <RequiredLabel>
                <FormattedMessage defaultMessage="Ordre du jour" />
              </RequiredLabel>
            }
            nativeSelectProps={{ ...field, onChange: onOrdreDuJourSelected }}
            state={errors.ordreDuJourId ? 'error' : 'default'}
            stateRelatedMessage={errors.ordreDuJourId?.message}
          >
            <option value="" disabled>
              <FormattedMessage defaultMessage="Sélectionner un ordre du jour" />
            </option>
            {(ordresDuJour?.items ?? []).map((ordreDuJour) => (
              <option value={ordreDuJour.id} key={ordreDuJour.id}>
                <FormattedMessage
                  defaultMessage={`ODJ {date} - {name} - {initials} - {formation}`}
                  values={{
                    date: formatDateOnly(ordreDuJour.sessionMeetingDate),
                    formation: capitalize(formatMessage(FormationEnumMessages[ordreDuJour.formation])),
                    initials: toInitials(ordreDuJour.presidentDeSeance),
                    name: normalizeSessionName(ordreDuJour.session),
                  }}
                />
              </option>
            ))}
          </Select>
        )}
      />

      <Controller
        name="sessionMeetingDate"
        control={control}
        render={({ field }) => (
          <Input
            label={
              <FormattedMessage
                defaultMessage={`<mandatory>Date de la séance</mandatory>`}
                values={{ mandatory: (chunk) => <RequiredLabel>{chunk}</RequiredLabel> }}
              />
            }
            nativeInputProps={{ type: 'date', ...field }}
            state={errors.sessionMeetingDate ? 'error' : 'default'}
            stateRelatedMessage={errors.sessionMeetingDate?.message}
          />
        )}
      />

      <Controller
        name="sessionMeetingStartingTime"
        control={control}
        render={({ field }) => (
          <Input
            label={
              <RequiredLabel>
                <FormattedMessage defaultMessage="Heure de début de la séance" />
              </RequiredLabel>
            }
            nativeInputProps={{ type: 'time', ...field }}
            state={errors.sessionMeetingStartingTime ? 'error' : 'default'}
            stateRelatedMessage={errors.sessionMeetingStartingTime?.message}
          />
        )}
      />

      <Controller
        name="sessionMeetingEndingTime"
        control={control}
        render={({ field }) => (
          <Input
            label={
              <RequiredLabel>
                <FormattedMessage defaultMessage="Heure de fin de la séance" />
              </RequiredLabel>
            }
            nativeInputProps={{ type: 'time', ...field }}
            state={errors.sessionMeetingEndingTime ? 'error' : 'default'}
            stateRelatedMessage={errors.sessionMeetingEndingTime?.message}
          />
        )}
      />

      <PresidentDeSeanceSelector
        // oxlint-disable-next-line typescript/no-explicit-any
        control={control as any}
        formation={session.formation}
        includeIds={recordedMemberIds}
        name="presidentDeSeanceId"
      />

      <AbsentMemberSelector
        name="memberIds"
        formation={session.formation}
        // oxlint-disable-next-line typescript/no-explicit-any
        control={control as any}
        includeIds={recordedMemberIds}
      />

      <Controller
        control={control}
        name="secretaireDeSeanceId"
        render={({ field }) => (
          <Select
            disabled={field.disabled || isFetchingSecretairesDeSeance}
            label={
              <RequiredLabel>
                <FormattedMessage defaultMessage={'Secrétaire de séance'} />
              </RequiredLabel>
            }
            nativeSelectProps={{
              value: field.value,
              onChange: (e) => field.onChange(e.target.value),
            }}
            state={errors.secretaireDeSeanceId ? 'error' : undefined}
            stateRelatedMessage={errors.secretaireDeSeanceId?.message}
          >
            <option value="" disabled>
              <FormattedMessage defaultMessage={'Sélectionner le secrétaire général'} />
            </option>

            {secretairesDeSeance.map((s) => (
              <option key={s.id} value={s.id}>
                {memberFullName(s)}
              </option>
            ))}
          </Select>
        )}
      />

      <JusticeContactSelector
        label={
          <RequiredLabel>
            <FormattedMessage defaultMessage={`Représentant DSJ`} />
          </RequiredLabel>
        }
        // oxlint-disable-next-line typescript/no-explicit-any
        control={control as any}
        name="justiceContactId"
      />

      <Controller
        name="hasRenunciation"
        control={control}
        render={({ field }) => (
          <ToggleSwitch
            label={
              <FormattedMessage
                defaultMessage={`Renonciation du ministère au délai de convocation de huit jours`}
              />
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
          { children: 'Annuler', priority: 'secondary', onClick: cancel, type: 'button' },
          {
            children: officialReportId ? (
              <FormattedMessage defaultMessage="Mettre à jour" />
            ) : (
              <FormattedMessage defaultMessage="Générer le PV" />
            ),
            disabled:
              !isValid || (Boolean(officialReportId) && !isDirty && changedSinceValidation.length === 0),
            type: 'submit',
          },
        ]}
      />
    </form>
  );
}
