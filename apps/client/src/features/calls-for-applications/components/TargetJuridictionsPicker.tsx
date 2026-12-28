import Button from '@codegouvfr/react-dsfr/Button';
import Tag from '@codegouvfr/react-dsfr/Tag';
import { useId, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { SearchableCheckboxList } from '@/shared/ui/searchable-checkbox-list';
import { Tooltip } from '@/shared/ui/tooltip';
import { matchesSearch } from '@/utils/string.utils';
import type { FoundCallForApplicationsFormDto } from '@api/types';

import { GuidelinesAdaptationBadge } from './GuidelinesAdaptationBadge';
import { TargetTags } from './TargetTags';

/** the juridictions of one type that a specific call targets: a search narrows a list of more than a hundred */
export function TargetJuridictionsPicker(props: {
  guidelinesAdaptations: readonly string[];
  checked: readonly string[];
  juridictionGroup: FoundCallForApplicationsFormDto['targetJuridictionTypes'][number];
  /** the type is checked without any juridiction: the form stays incomplete */
  isEmpty: boolean;
  onGuidelinesAdaptationsChange: (guidelinesAdaptations: string[]) => void;
  onChange: (checked: string[]) => void;
}) {
  const { formatMessage } = useIntl();
  const [search, setSearch] = useState('');
  // both pickers may show at once: each names its type for a screen reader to tell them apart
  const { juridictions, type, typeInSentence: group } = props.juridictionGroup;
  const isOfGroup = (id: string) => juridictions.some((juridiction) => juridiction.id === id);
  const checkedInGroup = props.checked.filter(isOfGroup);
  const [isOpen, setOpen] = useState(checkedInGroup.length === 0);
  const titleId = useId();
  const listId = useId();
  const error = formatMessage(
    { defaultMessage: 'Choisissez au moins une juridiction parmi les {group}' },
    { group },
  );
  const chosen = juridictions.filter((juridiction) => checkedInGroup.includes(juridiction.id));

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="fr-mb-0 fr-text--md font-bold" id={titleId}>
          {type.label}
        </p>
        <Button
          aria-controls={listId}
          aria-expanded={isOpen}
          className="shrink-0"
          iconId={isOpen ? 'fr-icon-arrow-up-s-line' : 'fr-icon-arrow-down-s-line'}
          iconPosition="right"
          onClick={() => setOpen(!isOpen)}
          priority="tertiary no outline"
          size="small"
          type="button"
        >
          {isOpen ? (
            <FormattedMessage defaultMessage="Masquer la liste" />
          ) : (
            <FormattedMessage defaultMessage="Afficher la liste" />
          )}{' '}
          <span className="fr-sr-only">
            <FormattedMessage defaultMessage="des {group}" values={{ group }} />
          </span>
        </Button>
      </div>
      {isOpen ? (
        <div id={listId}>
          <SearchableCheckboxList
            checked={checkedInGroup}
            buttonsLabelSuffix={formatMessage({ defaultMessage: 'parmi les {group}' }, { group })}
            canShowCheckedOnly
            countLabel={
              <>
                <FormattedMessage
                  defaultMessage="{count, plural, =0 {Aucune juridiction sélectionnée} one {# juridiction sélectionnée} other {# juridictions sélectionnées}}"
                  values={{ count: checkedInGroup.length }}
                />{' '}
                <span className="fr-sr-only">
                  <FormattedMessage defaultMessage="parmi les {group}" values={{ group }} />
                </span>
              </>
            }
            emptyLabel={<FormattedMessage defaultMessage="Aucune juridiction ne correspond à la recherche" />}
            error={props.isEmpty ? error : undefined}
            legend={<span className="fr-sr-only">{type.label}</span>}
            onChange={(checked) =>
              props.onChange([...props.checked.filter((id) => !isOfGroup(id)), ...checked])
            }
            onSearchChange={setSearch}
            options={juridictions
              .filter((juridiction) => matchesSearch(juridiction.label, search))
              .map((juridiction) => ({
                ...juridiction,
                aside: checkedInGroup.includes(juridiction.id) && (
                  <Tooltip
                    label={<FormattedMessage defaultMessage="Sur la durée d'affectation du poste actuel" />}
                  >
                    <Tag
                      nativeButtonProps={{
                        // a button in a form submits it by default
                        type: 'button',
                        onClick: () =>
                          props.onGuidelinesAdaptationsChange(
                            props.guidelinesAdaptations.includes(juridiction.id)
                              ? props.guidelinesAdaptations.filter((id) => id !== juridiction.id)
                              : [...props.guidelinesAdaptations, juridiction.id],
                          ),
                      }}
                      pressed={props.guidelinesAdaptations.includes(juridiction.id)}
                      small
                    >
                      <FormattedMessage defaultMessage="Adapter les lignes directrices de gestion" />{' '}
                      <span className="fr-sr-only">
                        <FormattedMessage
                          defaultMessage="sur la durée d'affectation du poste actuel pour {juridiction}"
                          values={{ juridiction: juridiction.label }}
                        />
                      </span>
                    </Tag>
                  </Tooltip>
                ),
              }))}
            search={search}
            searchLabel={formatMessage(
              { defaultMessage: 'Rechercher une juridiction parmi les {group}' },
              { group },
            )}
          />
        </div>
      ) : chosen.length === 0 ? (
        <>
          <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
            <FormattedMessage defaultMessage="Aucune juridiction sélectionnée" />{' '}
            <span className="fr-sr-only">
              <FormattedMessage defaultMessage="parmi les {group}" values={{ group }} />
            </span>
          </p>
          {props.isEmpty && <p className="fr-error-text fr-mt-0 fr-mb-0">{error}</p>}
        </>
      ) : (
        <TargetTags
          targets={chosen.map(({ id, label, shortLabel }) => ({
            badge: props.guidelinesAdaptations.includes(id) && <GuidelinesAdaptationBadge />,
            id,
            label,
            shortLabel,
          }))}
        />
      )}
    </section>
  );
}
