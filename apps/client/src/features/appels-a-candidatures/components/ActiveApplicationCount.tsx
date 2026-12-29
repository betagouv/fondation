import { FormattedMessage } from 'react-intl';

export function ActiveApplicationCount(props: { count: number }) {
  return (
    <FormattedMessage
      defaultMessage="{count, plural, one {# candidature active} other {# candidatures actives}}"
      values={{ count: props.count }}
    />
  );
}
