import { createElement, Fragment, type PropsWithChildren } from 'react';
import { useIntl } from 'react-intl';

import { type PlainDateOnly } from '@/utils/date-only.util';

import { useIntlAge, useIntlBirthDate, useIntlPosteDuration } from './hooks';

function Formatted(props: PropsWithChildren) {
  const { textComponent } = useIntl();

  if (!props.children) return null;
  return createElement(textComponent ?? Fragment, undefined, props.children);
}

export function FormattedAge(props: { value: PlainDateOnly }) {
  const format = useIntlAge();
  return <Formatted>{format(props.value)}</Formatted>;
}

export function FormattedPosteDuration(props: { value: PlainDateOnly | null | undefined }) {
  const formatDuration = useIntlPosteDuration();
  const formatted = formatDuration(props.value);

  return <Formatted>{formatted}</Formatted>;
}

export function FormattedBirthDate(props: { value: PlainDateOnly | null | undefined }) {
  const formatBirthDate = useIntlBirthDate();
  const formatted = formatBirthDate(props.value);

  return <Formatted>{formatted}</Formatted>;
}
