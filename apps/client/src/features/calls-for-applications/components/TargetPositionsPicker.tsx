import Checkbox from '@codegouvfr/react-dsfr/Checkbox';
import Input from '@codegouvfr/react-dsfr/Input';
import Tag from '@codegouvfr/react-dsfr/Tag';
import { useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import { RequiredLabel } from '@/shared/ui/required-label';
import type { CreateCallForApplicationsDto, FoundCallForApplicationsFormDto } from '@api/types';

type ProfiledPosition = NonNullable<CreateCallForApplicationsDto['profiledPositions']>[number];
type Position = ProfiledPosition['position'];

/**
 * the positions of the Cour de cassation a call targets with those it adapts the guidelines for and those it
 * profiles with the duties they cover
 */
export function TargetPositionsPicker(props: {
  adapted: readonly Position[];
  checked: readonly Position[];
  form: Pick<
    FoundCallForApplicationsFormDto,
    'positionPrecisionMaxLength' | 'profilablePositions' | 'targetPositions'
  >;
  onChange: (changes: {
    guidelinesAdaptedPositions?: Position[];
    profiledPositions?: ProfiledPosition[];
    targetPositions?: Position[];
  }) => void;
  /** the document of the call prints each precision */
  precisionRequired: boolean;
  profiled: readonly ProfiledPosition[];
}) {
  const { adapted, checked, form, onChange, profiled } = props;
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
      {checked.length > 0 && (
        <fieldset className="fr-m-0 fr-p-0 flex flex-col gap-6 border-0">
          <legend className="fr-fieldset__legend fr-text--regular mx-0 px-0 font-bold">
            <FormattedMessage defaultMessage="Adaptation des lignes directrices de gestion" />
            <span className="fr-hint-text fr-mt-1v font-normal">
              <FormattedMessage defaultMessage="Les postes pour lesquels le Conseil peut adapter la durée d'affectation dans le poste actuel" />
            </span>
          </legend>
          <ul className="fr-tags-group -mb-2">
            {form.targetPositions
              .filter(({ id }) => checked.includes(id))
              .map(({ id, label }) => (
                <li key={id}>
                  <Tag
                    nativeButtonProps={{
                      onClick: () =>
                        onChange({
                          guidelinesAdaptedPositions: adapted.includes(id)
                            ? adapted.filter((position) => position !== id)
                            : [...adapted, id],
                        }),
                      // a button in a form submits it by default
                      type: 'button',
                    }}
                    pressed={adapted.includes(id)}
                  >
                    {label}{' '}
                    <span className="fr-sr-only">
                      <FormattedMessage defaultMessage="lignes directrices de gestion adaptées" />
                    </span>
                  </Tag>
                </li>
              ))}
          </ul>
        </fieldset>
      )}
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
                  hintText={
                    props.precisionRequired ? undefined : (
                      <FormattedMessage defaultMessage="Précision facultative" />
                    )
                  }
                  key={id}
                  label={
                    <>
                      <span className="fr-sr-only">
                        <FormattedMessage defaultMessage="Précision du poste" />{' '}
                      </span>
                      {label}
                      {props.precisionRequired && <RequiredLabel />}
                    </>
                  }
                  nativeTextAreaProps={{
                    maxLength: form.positionPrecisionMaxLength,
                    onChange: (event) =>
                      onChange({ profiledPositions: withPrecision(id, event.target.value) }),
                    required: props.precisionRequired,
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
