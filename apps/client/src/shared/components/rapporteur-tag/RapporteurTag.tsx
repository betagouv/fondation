import { colors } from '@codegouvfr/react-dsfr';
import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import Tag from '@codegouvfr/react-dsfr/Tag';
import clsx from 'clsx';
import { useIntl } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';
import { membreFullName, toInitials } from '@/utils/user.utils';

const currentUserStyle = {
  backgroundColor: colors.options.brownCafeCreme._925_125.default,
  color: colors.options.brownCafeCreme.sun383moon885.default,
};

export function RapporteurTag(props: {
  enableTooltip?: boolean;
  excludedTitle?: string;
  isCurrentUser?: boolean;
  rapporteur: { firstName: string; lastName: string };
}) {
  const { formatMessage } = useIntl();

  const tag = (
    <Tag
      className={clsx(
        'min-h-7! min-w-11.5 gap-1 py-0! text-[0.8125rem]',
        props.excludedTitle && 'bg-(--background-contrast-warning)! text-(--text-default-warning)!',
      )}
      style={props.isCurrentUser ? currentUserStyle : undefined}
    >
      {props.excludedTitle ? (
        <i aria-hidden className={clsx(cx('fr-icon-error-line'), 'shrink-0 before:block before:size-4!')} />
      ) : null}
      {toInitials(props.rapporteur)}
    </Tag>
  );

  const label =
    props.excludedTitle ??
    (props.isCurrentUser ? formatMessage({ defaultMessage: 'Vous' }) : membreFullName(props.rapporteur));

  return props.enableTooltip === false ? tag : <Tooltip label={label}>{tag}</Tooltip>;
}
