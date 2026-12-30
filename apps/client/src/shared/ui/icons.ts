import type { FrIconClassName, RiIconClassName } from '@codegouvfr/react-dsfr/fr/generatedFromCss/classNames';

export type IconClassName = FrIconClassName | RiIconClassName;

export const ACTION_ICONS = {
  delete: 'fr-icon-delete-bin-fill',
  details: 'fr-icon-eye-line',
  download: 'fr-icon-download-line',
  edit: 'fr-icon-edit-fill',
  history: 'ri-history-fill',
  ordreDuJourMetadata: 'ri-calendar-event-line',
  ordreDuJourPropositions: 'ri-file-copy-2-line',
  publish: 'ri-megaphone-fill',
} as const satisfies Record<string, IconClassName>;
