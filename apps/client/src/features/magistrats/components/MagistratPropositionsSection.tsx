import { useCallback } from 'react';
import { FormattedMessage } from 'react-intl';

import { useMagistratPropositionsQuery } from '@queries/magistrats.queries';

import { MagistratPropositionsTable } from './MagistratPropositionsTable';

export function MagistratPropositionsSection(props: { context: 'sg' | 'membre'; magistratId: string }) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useMagistratPropositionsQuery({
    magistratId: props.magistratId,
  });

  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  if (isLoading) {
    return (
      <p className="fr-mb-0">
        <FormattedMessage defaultMessage="Chargement..." />
      </p>
    );
  }

  const propositions = data?.pages.flatMap((page) => page?.items ?? []) ?? [];
  if (propositions.length === 0) {
    return (
      <p className="fr-mb-0">
        <FormattedMessage defaultMessage="Aucune proposition" />
      </p>
    );
  }

  return (
    <>
      <MagistratPropositionsTable
        context={props.context}
        onEndReached={fetchMore}
        propositions={propositions}
      />
    </>
  );
}
