import { useId, type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { RequiredLabel } from '@/shared/ui/required-label';
import type { ListedApiClientsDto } from '@api/types';

type Scope = ListedApiClientsDto['scopes'][number];

/** In DSFR markup rather than react-dsfr's Checkbox, which leaves no room for a field between two boxes */
export function ApiScopesFieldset(props: {
  checkedIds: readonly Scope['id'][];
  onChange: (scope: Scope, checked: boolean) => void;
  /** rendered right under the checkbox of a scope */
  renderLimit?: (scope: Scope) => ReactNode;
  required?: boolean;
  scopes: readonly Scope[];
  showsDefaultLimit?: boolean;
}) {
  const id = useId();
  const legend = <FormattedMessage defaultMessage="Accès autorisés" />;

  return (
    <fieldset aria-labelledby={`${id}-legend`} className="fr-fieldset">
      <legend className="fr-fieldset__legend fr-text--regular" id={`${id}-legend`}>
        {props.required ? <RequiredLabel>{legend}</RequiredLabel> : legend}
      </legend>
      {props.scopes.map((scope) => (
        <div className="fr-fieldset__element" key={scope.id}>
          <div className="fr-checkbox-group">
            <input
              aria-describedby={`${id}-${scope.id}-routes`}
              checked={props.checkedIds.includes(scope.id)}
              id={`${id}-${scope.id}`}
              onChange={(event) => props.onChange(scope, event.target.checked)}
              type="checkbox"
              value={scope.id}
            />
            <label className="fr-label" htmlFor={`${id}-${scope.id}`}>
              {scope.label}
              {props.showsDefaultLimit && (
                <span className="fr-hint-text">
                  <FormattedMessage
                    defaultMessage="{limit} appels par minute par défaut"
                    values={{ limit: scope.defaultLimitPerMinute }}
                  />
                </span>
              )}
            </label>
            {/* out of the label: read once as a description, and a path selected to copy leaves the box as it is */}
            <div className="fr-hint-text fr-ml-8v" id={`${id}-${scope.id}-routes`}>
              {scope.routes.map(({ method, path }) => (
                <code className="block" key={`${method} ${path}`}>
                  {method} {path}
                </code>
              ))}
            </div>
          </div>
          {props.renderLimit?.(scope)}
        </div>
      ))}
    </fieldset>
  );
}
