import Button from '@codegouvfr/react-dsfr/Button';
import Select from '@codegouvfr/react-dsfr/Select';
import { useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { RequiredLabel } from '@/shared/ui/required-label';
import { Tooltip } from '@/shared/ui/tooltip';
import { requiresElision } from '@/utils/string.utils';
import type { CreateAppelACandidaturesDto, FoundAppelACandidaturesFormDto } from '@api/types';

import { GuidelinesAdaptationTag } from './GuidelinesAdaptationTag';
import { PosteProfileCombobox } from './PosteProfileCombobox';

type TargetPoste = NonNullable<CreateAppelACandidaturesDto['targetPostes']>[number];
type Form = Pick<FoundAppelACandidaturesFormDto, 'postePrecisionMaxLength' | 'targetPostes'>;
type PosteOption = Form['targetPostes'][number];

/** a poste of the form: its key tells apart the new ones that have no id yet */
export type DraftPoste = TargetPoste & { key: string; label: string };

function isPosteOf(
  option: PosteOption,
  poste: Pick<TargetPoste, 'chamber' | 'fonction' | 'profiled'>,
): boolean {
  return (
    option.fonction.id === poste.fonction &&
    (option.chamber?.id ?? null) === poste.chamber &&
    option.profiled === poste.profiled
  );
}

/** the postes in the order the form offers them and in the order of the clicks within one option */
export function sortedPostes<T extends Pick<TargetPoste, 'chamber' | 'fonction' | 'profiled'>>(
  postes: readonly T[],
  options: readonly PosteOption[],
): T[] {
  const rankOf = (poste: T) => options.findIndex((option) => isPosteOf(option, poste));
  return postes.toSorted((a, b) => rankOf(a) - rankOf(b));
}

function TargetPosteFields(props: {
  form: Form;
  isTaken: (option: PosteOption) => boolean;
  /** "Conseiller (profilé) n° 2" among several postes of the same name */
  name: string;
  namedPosteProfileIds: readonly string[];
  onChange: (
    change: Pick<DraftPoste, 'adaptsGuidelines'> | Pick<DraftPoste, 'posteProfileId' | 'precision'>,
  ) => void;
  onPick: (option: PosteOption) => void;
  onRemove: () => void;
  /** null until the list picks its poste */
  poste: DraftPoste | null;
  precisionRequired: boolean;
}) {
  const { formatMessage } = useIntl();
  const { onChange, poste } = props;
  const picked = poste ? props.form.targetPostes.findIndex((option) => isPosteOf(option, poste)) : -1;
  const removal = poste
    ? formatMessage(
        { defaultMessage: 'Retirer le poste {elided, select, true {d’} other {de }}{name}' },
        { elided: requiresElision(props.name), name: props.name },
      )
    : formatMessage({ defaultMessage: 'Retirer {name}' }, { name: props.name });

  return (
    <fieldset className="fr-m-0 fr-p-0 flex flex-col gap-3 border-0">
      <legend className="fr-sr-only">{props.name}</legend>
      <div className="flex items-end gap-2">
        <Select
          className="fr-mb-0 grow"
          label={
            <span className="fr-sr-only">
              <FormattedMessage defaultMessage="Intitulé du poste" />
            </span>
          }
          nativeSelectProps={{
            onChange: (event) => {
              const option = props.form.targetPostes[Number(event.target.value)];
              if (option) props.onPick(option);
            },
            value: picked === -1 ? '' : picked,
          }}
        >
          <option disabled hidden value="">
            {formatMessage({ defaultMessage: 'Choisir un poste' })}
          </option>
          {props.form.targetPostes.map((option, index) => (
            <option disabled={index !== picked && props.isTaken(option)} key={option.label} value={index}>
              {option.label}
            </option>
          ))}
        </Select>
        <Tooltip isVisualOnly label={removal}>
          <Button
            className="max-h-10! min-h-10! w-10! max-w-10! items-center justify-center p-0! text-(--text-default-error)! before:m-0!"
            iconId="fr-icon-delete-line"
            nativeButtonProps={{ type: 'button' }}
            onClick={props.onRemove}
            priority="tertiary"
            size="small"
          >
            <span className="fr-sr-only">{removal}</span>
          </Button>
        </Tooltip>
      </div>
      {poste?.profiled && (
        <PosteProfileCombobox
          maxLength={props.form.postePrecisionMaxLength}
          onChange={onChange}
          posteProfileId={poste.posteProfileId ?? null}
          precision={poste.precision ?? null}
          required={props.precisionRequired}
          suggested={(props.form.targetPostes[picked]?.postesProfiles ?? []).filter(
            ({ id }) => id === poste.posteProfileId || !props.namedPosteProfileIds.includes(id),
          )}
          titleInSentence={props.form.targetPostes[picked]?.titleInSentence ?? ''}
        />
      )}
      {poste && (
        <GuidelinesAdaptationTag
          onToggle={() => onChange({ adaptsGuidelines: !poste.adaptsGuidelines })}
          pressed={poste.adaptsGuidelines}
          target={props.name}
        />
      )}
    </fieldset>
  );
}

export function TargetPostesPicker(props: {
  form: Form;
  onChange: (postes: DraftPoste[]) => void;
  postes: readonly DraftPoste[];
  /** the document of the appel prints each precision */
  precisionRequired: boolean;
}) {
  const { formatMessage } = useIntl();
  const { form, onChange, postes } = props;
  // a poste removed takes the focus with it: it goes to the button that adds one
  const addButton = useRef<HTMLButtonElement>(null);
  // the lists that have not picked their poste yet: the appel does not hold them
  const [blanks, setBlanks] = useState<string[]>(() => (postes.length === 0 ? [crypto.randomUUID()] : []));
  const isTaken = (option: PosteOption) =>
    !option.repeatable && postes.some((poste) => isPosteOf(option, poste));
  const lines = [
    ...postes.map((poste) => ({ key: poste.key, label: poste.label, poste })),
    ...blanks.map((key) => ({
      key,
      label: formatMessage({ defaultMessage: 'le poste à choisir' }),
      poste: null,
    })),
  ];

  return (
    <fieldset className="fr-m-0 fr-p-0 flex flex-col gap-4 border-0">
      <legend className="fr-label fr-mb-2v p-0">
        <RequiredLabel>
          <span className="font-bold">
            <FormattedMessage defaultMessage="Postes cibles" />
          </span>
        </RequiredLabel>
        <span className="fr-hint-text">
          <FormattedMessage defaultMessage="Un poste profilé peut être ajouté plusieurs fois, chacun avec sa propre précision" />
        </span>
      </legend>
      {lines.map(({ key, label, poste }) => {
        const same = lines.filter((line) => line.label === label);
        return (
          <TargetPosteFields
            form={form}
            isTaken={isTaken}
            key={key}
            name={
              same.length > 1
                ? formatMessage(
                    { defaultMessage: '{label} n° {rank}' },
                    { label, rank: same.findIndex((line) => line.key === key) + 1 },
                  )
                : label
            }
            namedPosteProfileIds={postes.flatMap(({ posteProfileId }) =>
              posteProfileId ? [posteProfileId] : [],
            )}
            onChange={(change) =>
              onChange(postes.map((line) => (line.key === key ? { ...line, ...change } : line)))
            }
            onPick={(option) => {
              const picked = {
                chamber: option.chamber?.id ?? null,
                fonction: option.fonction.id,
                // the API gives back its id to a poste not profiled picked again
                id: null,
                label: option.label,
                posteProfileId: null,
                profiled: option.profiled,
              };
              if (poste)
                return onChange(
                  postes.map((line) =>
                    line.key === key
                      ? { ...line, ...picked, precision: option.profiled ? line.precision : null }
                      : line,
                  ),
                );
              setBlanks(blanks.filter((blank) => blank !== key));
              onChange([...postes, { ...picked, adaptsGuidelines: false, key, precision: null }]);
            }}
            onRemove={() => {
              if (poste) onChange(postes.filter((line) => line.key !== key));
              else setBlanks(blanks.filter((blank) => blank !== key));
              addButton.current?.focus();
            }}
            poste={poste}
            precisionRequired={props.precisionRequired}
          />
        );
      })}
      <div>
        <Button
          className="btn-compact"
          iconId="fr-icon-add-line"
          nativeButtonProps={{ type: 'button' }}
          onClick={() => setBlanks([...blanks, crypto.randomUUID()])}
          priority="secondary"
          ref={addButton}
          size="small"
        >
          <FormattedMessage defaultMessage="Ajouter un poste" />
        </Button>
      </div>
    </fieldset>
  );
}
