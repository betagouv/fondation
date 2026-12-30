import clsx from 'clsx';
import { useId, type Ref } from 'react';
import { FormattedMessage } from 'react-intl';

import { MEMBRE_TAG } from '../membre-tag';
import type { NonAffectableReason } from '../membres-deportes/rapporteurs-deportes';
import { PrioriteBadge } from '@/shared/components/priorite-badge';
import { PrioriteEnum } from '@/shared/enums/priorite.enum';
import { Dropdown, type DropdownHandle } from '@/shared/ui/dropdown';
import { membreFullName } from '@/utils/user.utils';

const PRIORITE_ITEMS = Object.values(PrioriteEnum);

const NO_EXCLUSION: ReadonlyMap<string, string> = new Map();

const NO_RAPPORTEUR = 'none';

export function PrioriteSelect(props: {
  disabled?: boolean;
  onChange: (value: PrioriteEnum[]) => void;
  value: readonly PrioriteEnum[];
}) {
  const options = PRIORITE_ITEMS.map((priorite) => ({
    label: <PrioriteBadge priorite={priorite} small={false} />,
    value: priorite,
  }));

  return (
    <Dropdown
      disabled={props.disabled}
      label={<FormattedMessage defaultMessage="Définir une priorité" />}
      multiple
      onSelect={(values) => props.onChange(values as PrioriteEnum[])}
      options={options}
      placeholder={<FormattedMessage defaultMessage="Sélectionner" />}
      selected={props.value}
    />
  );
}

type Rapporteur = { firstName: string; lastName: string; userId: string };

export function RapporteurSelect(props: {
  available: readonly Rapporteur[];
  disabled?: boolean;
  excludedTitleByRapporteurId?: ReadonlyMap<string, string>;
  /** why a membre cannot become a rapporteur of the proposition */
  nonAffectableReason?: (membreId: string) => NonAffectableReason | undefined;
  onChange: (ids: string[]) => void;
  onClear?: () => void;
  ref?: Ref<DropdownHandle>;
  value: readonly string[];
}) {
  const {
    available,
    excludedTitleByRapporteurId = NO_EXCLUSION,
    nonAffectableReason,
    onChange,
    onClear,
    ref,
    value,
  } = props;
  const hintId = useId();

  const blockedReasons = new Set<NonAffectableReason>();
  const rapporteurOptions = [...available]
    .sort((a, b) => a.lastName.localeCompare(b.lastName))
    .map((rapporteur) => {
      const reason = nonAffectableReason?.(rapporteur.userId);
      const nonAffectable = !!reason;
      if (reason) blockedReasons.add(reason);
      // the reason already tells why a membre cannot be chosen
      const title = nonAffectable ? undefined : excludedTitleByRapporteurId.get(rapporteur.userId);

      return {
        disabled: nonAffectable,
        label: (
          <span
            className={clsx(
              MEMBRE_TAG,
              nonAffectable
                ? 'text-(--text-disabled-grey)!'
                : title
                  ? 'text-(--text-default-warning)!'
                  : 'text-(--text-action-high-blue-france)!',
            )}
            title={title}
          >
            {reason === 'DEPORTE' ? (
              <FormattedMessage
                defaultMessage="{membre} (déport)"
                values={{ membre: membreFullName(rapporteur) }}
              />
            ) : reason === 'EXCLUDED_MAGISTRAT' ? (
              <FormattedMessage
                defaultMessage="{membre} (magistrat exclu)"
                values={{ membre: membreFullName(rapporteur) }}
              />
            ) : (
              membreFullName(rapporteur)
            )}
            {title && (
              <>
                {/* keeps the warning apart from the membre name in the accessible name of an option */}{' '}
                <span className="fr-sr-only">{title}</span>
              </>
            )}
          </span>
        ),
        value: rapporteur.userId,
      };
    });

  const options = onClear
    ? [
        {
          label: (
            <span
              className={clsx(
                MEMBRE_TAG,
                'fr-tag--icon-left fr-icon-close-circle-line text-(--text-action-high-blue-france)!',
              )}
            >
              <FormattedMessage defaultMessage="Aucun" />
            </span>
          ),
          value: NO_RAPPORTEUR,
        },
        ...rapporteurOptions,
      ]
    : rapporteurOptions;

  return (
    <>
      <Dropdown
        aria-describedby={blockedReasons.size > 0 ? hintId : undefined}
        disabled={props.disabled}
        label={<FormattedMessage defaultMessage="Affecter un rapporteur" />}
        multiple
        onSelect={(ids) => {
          if (ids.includes(NO_RAPPORTEUR)) onClear?.();
          else onChange(ids);
        }}
        options={options}
        placeholder={<FormattedMessage defaultMessage="Sélectionner" />}
        ref={ref}
        selected={value}
      />
      {blockedReasons.size > 0 && (
        <p className="fr-hint-text fr-mb-0" id={hintId}>
          {blockedReasons.has('DEPORTE') && (
            <FormattedMessage defaultMessage="Un membre déporté de ce dossier ne peut pas être affecté : retirez d'abord son déport." />
          )}
          {blockedReasons.size > 1 && ' '}
          {blockedReasons.has('EXCLUDED_MAGISTRAT') && (
            <FormattedMessage defaultMessage="Un membre pour qui le magistrat proposé est exclu ne peut pas être affecté." />
          )}
        </p>
      )}
    </>
  );
}
