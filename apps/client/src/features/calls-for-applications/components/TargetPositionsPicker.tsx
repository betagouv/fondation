import Checkbox from '@codegouvfr/react-dsfr/Checkbox';
import Input from '@codegouvfr/react-dsfr/Input';
import Tag from '@codegouvfr/react-dsfr/Tag';
import { useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import { RequiredLabel } from '@/shared/ui/required-label';
import type { CreateCallForApplicationsDto, FoundCallForApplicationsFormDto } from '@api/types';

type ProfiledPosition = NonNullable<CreateCallForApplicationsDto['profiledPositions']>[number];
type Position = ProfiledPosition['position'];

/** the positions of the Cour de cassation a call targets and those it profiles with the duties they cover */
export function TargetPositionsPicker(props: {
  checked: readonly Position[];
  form: Pick<
    FoundCallForApplicationsFormDto,
    'positionPrecisionMaxLength' | 'profilablePositions' | 'targetPositions'
  >;
  onChange: (changes: { profiledPositions?: ProfiledPosition[]; targetPositions?: Position[] }) => void;
  profiled: readonly ProfiledPosition[];
}) {
  const { checked, form, onChange, profiled } = props;
  const checkedProfilable = form.targetPositions.filter(
    ({ id }) => checked.includes(id) && form.profilablePositions.some((profilable) => profilable.id === id),
  );
  // a click on the tag by mistake would otherwise lose the precision typed
  const unprofiledPrecisions = useRef(new Map<Position, string | null>());
  const profiledOf = (id: Position) => profiled.find(({ position }) => position === id);
  const withPrecision = (id: Position, precision: string) =>
    profiled.map((item) => (item.position === id ? { ...item, precision } : item));

  return (
    <div className="flex flex-col gap-8">
      <Checkbox
        className="fr-mb-0"
        legend={
          <RequiredLabel>
            <span className="font-bold">
              <FormattedMessage defaultMessage="Postes cibles" />
            </span>
          </RequiredLabel>
        }
        options={form.targetPositions.map(({ id, label }) => ({
          label,
          nativeInputProps: {
            checked: checked.includes(id),
            onChange: (event) =>
              onChange({
                targetPositions: event.target.checked
                  ? [...checked, id]
                  : checked.filter((position) => position !== id),
              }),
            value: id,
          },
        }))}
        orientation="horizontal"
      />
      {checkedProfilable.length > 0 && (
        <fieldset className="fr-m-0 fr-p-0 flex flex-col gap-6 border-0">
          <legend className="fr-fieldset__legend fr-text--regular mx-0 px-0 font-bold">
            <FormattedMessage defaultMessage="Postes profilés" />
            <span className="fr-hint-text fr-mt-1v font-normal">
              <FormattedMessage defaultMessage="Les postes dont les fonctions associées sont à préciser" />
            </span>
          </legend>
          <ul className="fr-tags-group -mb-2">
            {checkedProfilable.map(({ id, label }) => {
              const item = profiledOf(id);
              return (
                <li key={id}>
                  <Tag
                    nativeButtonProps={{
                      onClick: () => {
                        if (item) unprofiledPrecisions.current.set(id, item.precision ?? null);
                        onChange({
                          profiledPositions: item
                            ? profiled.filter(({ position }) => position !== id)
                            : [
                                ...profiled,
                                { position: id, precision: unprofiledPrecisions.current.get(id) ?? null },
                              ],
                        });
                      },
                      // a button in a form submits it by default
                      type: 'button',
                    }}
                    pressed={!!item}
                  >
                    {label}{' '}
                    <span className="fr-sr-only">
                      <FormattedMessage defaultMessage="profilé" />
                    </span>
                  </Tag>
                </li>
              );
            })}
          </ul>
          {checkedProfilable.map(({ id, label }) => {
            const item = profiledOf(id);
            return (
              item && (
                <Input
                  className="fr-mb-0"
                  hintText={<FormattedMessage defaultMessage="Précision facultative" />}
                  key={id}
                  label={
                    <>
                      <span className="fr-sr-only">
                        <FormattedMessage defaultMessage="Précision du poste" />{' '}
                      </span>
                      {label}
                    </>
                  }
                  nativeTextAreaProps={{
                    maxLength: form.positionPrecisionMaxLength,
                    onChange: (event) =>
                      onChange({ profiledPositions: withPrecision(id, event.target.value) }),
                    rows: 3,
                    value: item.precision ?? '',
                  }}
                  textArea
                />
              )
            );
          })}
        </fieldset>
      )}
    </div>
  );
}
