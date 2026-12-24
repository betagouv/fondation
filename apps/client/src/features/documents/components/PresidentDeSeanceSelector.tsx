import Select from '@codegouvfr/react-dsfr/Select';
import React from 'react';
import { useController, type UseControllerProps } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import { RequiredLabel } from '@/shared/ui/required-label';
import { memberFullName } from '@/utils/user.utils';
import type { FoundDocsMembersDto } from '@api/types';
import { useDocsMembersQuery } from '@queries/ordre-du-jour.queries';

export function PresidentDeSeanceSelector(
  props: UseControllerProps<{ presidentDeSeanceId: string }, 'presidentDeSeanceId'> & {
    formation: FormationEnum | undefined;
    includeIds?: readonly string[];
  },
) {
  const { formatMessage } = useIntl();
  const { field, fieldState } = useController(props);

  const { data: membersData, isFetching: isMembersFetching } = useDocsMembersQuery({
    formation: props.formation,
    includeIds: props.includeIds,
  });

  const [presidentsDeSeance, nonPresidentsDeSeance] = React.useMemo(
    () =>
      (membersData?.items ?? [])
        .toSorted((a, b) => a.lastName.localeCompare(b.lastName))
        .reduce(
          ([left, right], m) => {
            if (m.fonctionAuCsm) {
              left.push(m);
            } else {
              right.push(m);
            }
            return [left, right] as const;
          },
          [[], []] as [FoundDocsMembersDto['items'][number][], FoundDocsMembersDto['items'][number][]],
        ),
    [membersData],
  );

  const onChange = React.useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const value = e.currentTarget.value;
      field.onChange(value || null);
    },
    [field],
  );

  React.useEffect(() => {
    if (presidentsDeSeance.length > 0 && !fieldState.isDirty && !field.value) {
      const president = presidentsDeSeance.find((c) =>
        props.formation === 'PARQUET'
          ? c.fonctionAuCsm === 'PRESIDENT_PARQUET'
          : c.fonctionAuCsm === 'PRESIDENT_SIEGE',
      );
      if (president) field.onChange(president.id);
    }
  }, [props.formation, presidentsDeSeance, field, fieldState]);

  return (
    <>
      <Select
        disabled={isMembersFetching || field.disabled}
        label={
          <RequiredLabel>
            <FormattedMessage defaultMessage={`Président de séance`} />
          </RequiredLabel>
        }
        nativeSelectProps={{
          onChange,
          value: field.value ?? '',
        }}
        state={fieldState.error ? 'error' : 'default'}
        stateRelatedMessage={fieldState.error?.message}
      >
        <option disabled value="">
          <FormattedMessage defaultMessage="Sélectionner un président" />
        </option>
        {presidentsDeSeance.length > 0 && (
          <optgroup label={formatMessage({ defaultMessage: 'Président ou suppléant' })}>
            {presidentsDeSeance.map((c) => (
              <option key={c.id} value={c.id}>
                {memberFullName(c)}
              </option>
            ))}
          </optgroup>
        )}

        {nonPresidentsDeSeance.length > 0 && (
          <optgroup label={formatMessage({ defaultMessage: `Membres` })}>
            {nonPresidentsDeSeance.map((m) => (
              <option key={m.id} value={m.id}>
                {memberFullName(m)}
              </option>
            ))}
          </optgroup>
        )}
      </Select>
    </>
  );
}
