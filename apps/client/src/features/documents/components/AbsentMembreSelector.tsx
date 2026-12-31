import { useEffect, useMemo } from 'react';
import { useController, useWatch, type UseControllerProps } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';

import { MembreTagSelect } from '@/shared/components/membre-tag-select';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import { membreFullName } from '@/utils/user.utils';
import { useDocsMembresQuery } from '@queries/ordre-du-jour.queries';

export function AbsentMembreSelector(
  props: UseControllerProps<{ membreIds: string[]; presidentDeSeanceId: string }, 'membreIds'> & {
    formation: FormationEnum | null;
    includeIds?: readonly string[];
  },
) {
  const { formatMessage } = useIntl();

  const presidentDeSeanceId = useWatch({ control: props.control, name: 'presidentDeSeanceId' });
  const { field, fieldState } = useController(props);

  const { data: membresData, isPending: membresPending } = useDocsMembresQuery({
    formation: props.formation ?? undefined,
    includeIds: props.includeIds,
  });
  const membres = useMemo(
    () => new Map((membresData?.items ?? []).map((membre) => [membre.id, membre])),
    [membresData],
  );

  useEffect(() => {
    const selectedIds = new Set(field.value);
    if (selectedIds.has(presidentDeSeanceId)) {
      selectedIds.delete(presidentDeSeanceId);
      field.onChange([...selectedIds]);
    }
  }, [presidentDeSeanceId, field]);

  return (
    <MembreTagSelect
      disabled={membresPending || !props.formation}
      error={fieldState.error?.message}
      label={<FormattedMessage defaultMessage="Membres absents" />}
      nativeSelectProps={{ name: field.name, onBlur: field.onBlur, ref: field.ref }}
      onAdd={(id) => field.onChange([...new Set(field.value).add(id)])}
      onRemove={(id) => field.onChange(field.value.filter((value) => value !== id))}
      options={[...membres.values()]
        .filter((membre) => !field.value.includes(membre.id))
        .sort((a, b) => a.lastName.localeCompare(b.lastName))
        .map((membre) => ({
          disabled: presidentDeSeanceId === membre.id,
          id: membre.id,
          label: membreFullName(membre),
        }))}
      placeholder={<FormattedMessage defaultMessage="Sélectionner les membres absents" />}
      removeTitle={(membre) => formatMessage({ defaultMessage: 'Retirer {membre} des absents' }, { membre })}
      selected={field.value.flatMap((id) => {
        const membre = membres.get(id);
        return membre ? [{ id, label: membreFullName(membre) }] : [];
      })}
    />
  );
}
