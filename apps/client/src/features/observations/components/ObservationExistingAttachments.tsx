import { FormattedMessage, useIntl } from 'react-intl';

import type { Observation } from '@queries/observations.queries';

export function ObservationExistingAttachments(props: {
  attachments: Observation['attachments'];
  detachedAttachments: Observation['attachments'];
  onRemove?: (fileId: string) => void;
}) {
  const intl = useIntl();

  return (
    <div>
      <label className="fr-label fr-mb-2v block">
        <FormattedMessage
          defaultMessage={`{count, plural,
            one {Fichier existant}
            other {Fichiers existants}
          }`}
          values={{ count: props.attachments.length }}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        {props.attachments.map((attachment) => (
          <div
            className="fr-px-3v fr-py-2v flex items-center gap-2 rounded-sm bg-(--background-contrast-grey)"
            key={attachment.id}
          >
            <i className="ri-file-line" />
            <span className="text-sm">{attachment.name}</span>
            {props.onRemove && (
              <button
                className="fr-ml-2v text-(--text-default-error) hover:text-(--text-default-error)"
                onClick={() => props.onRemove?.(attachment.id)}
                title={intl.formatMessage({ defaultMessage: 'Supprimer {name}' }, { name: attachment.name })}
                type="button"
              >
                <i className="ri-close-line" />
              </button>
            )}
          </div>
        ))}
      </div>

      {props.detachedAttachments.length > 0 && (
        <div className="fr-mt-2v text-sm text-(--text-default-warning)">
          <FormattedMessage
            defaultMessage={`{count, plural,
              one {1 fichier sera supprimé}
              other {{count} fichiers seront supprimés}
            }`}
            values={{ count: props.detachedAttachments.length }}
          />
        </div>
      )}
    </div>
  );
}
