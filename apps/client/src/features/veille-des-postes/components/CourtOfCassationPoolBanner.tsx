import { type ReactNode, useId } from 'react';
import { FormattedList, FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import type { CourtOfCassationChamber, CourtOfCassationPool } from '@queries/veille-des-postes.queries';

type ChamberCount = {
  applicationCount: number;
  chamber: NonNullable<CourtOfCassationPool['chamber']>;
};

/**
 * the applications in progress for the position of the current tab whatever their call: by chamber for its presidents
 * then by profiled post: their pools stay apart from the pool of the position
 */
export function CourtOfCassationPoolBanner(props: {
  poolPathOf: (chamber: CourtOfCassationChamber | null) => string;
  pools: CourtOfCassationPool[];
  profiledPostPoolPathOf: (profiledPostId: string) => string;
}) {
  const own = props.pools.filter(({ profiledPost }) => !profiledPost);
  const applicationCount = own.reduce((total, pool) => total + pool.applicationCount, 0);
  const chambers = own.flatMap(({ applicationCount, chamber }) =>
    chamber && applicationCount > 0 ? [{ applicationCount, chamber }] : [],
  );
  const profiledPosts = props.pools.flatMap(({ applicationCount, profiledPost }) =>
    profiledPost ? [{ applicationCount, profiledPost }] : [],
  );

  const besideProfiledPosts = profiledPosts.length > 0;
  const position =
    chambers.length > 0 ? (
      <ChambersCount
        besideProfiledPosts={besideProfiledPosts}
        chambers={chambers}
        key="position"
        poolPathOf={props.poolPathOf}
      />
    ) : (
      <PoolCount
        count={applicationCount}
        key="position"
        to={applicationCount > 0 ? props.poolPathOf(null) : null}
      >
        {besideProfiledPosts ? (
          <FormattedMessage defaultMessage="pour les postes non profilés" />
        ) : (
          <FormattedMessage defaultMessage="pour ce poste" />
        )}
      </PoolCount>
    );
  const counts = [
    position,
    ...profiledPosts.map(({ applicationCount, profiledPost }) => (
      <PoolCount
        count={applicationCount}
        key={profiledPost.id}
        to={props.profiledPostPoolPathOf(profiledPost.id)}
      >
        <FormattedMessage
          defaultMessage="pour le poste profilé {precision}"
          values={{ precision: <Precision>{profiledPost.precision}</Precision> }}
        />
      </PoolCount>
    )),
  ];
  const inOneSentence = chambers.length === 0 && profiledPosts.length === 1;

  return (
    <div className="flex flex-col gap-y-2 border-x border-t border-(--border-contrast-grey) bg-(--background-alt-grey) px-4 py-3">
      {inOneSentence ? (
        <p className="fr-text--sm fr-mb-0">
          <FormattedList type="conjunction" value={counts} />
        </p>
      ) : (
        counts.map((count) => (
          <p className="fr-text--sm fr-mb-0" key={count.key}>
            {count}
          </p>
        ))
      )}
    </div>
  );
}

function ChambersCount(props: {
  besideProfiledPosts: boolean;
  chambers: ChamberCount[];
  poolPathOf: (chamber: CourtOfCassationChamber) => string;
}) {
  const [first, ...others] = props.chambers;
  if (first && others.length === 0) {
    const chamber = lowerFirst(first.chamber.label);

    return (
      <PoolCount count={first.applicationCount} to={props.poolPathOf(first.chamber.id)}>
        {props.besideProfiledPosts ? (
          <FormattedMessage
            defaultMessage="pour les postes non profilés de la {chamber}"
            values={{ chamber }}
          />
        ) : (
          <FormattedMessage defaultMessage="pour la {chamber}" values={{ chamber }} />
        )}
      </PoolCount>
    );
  }

  const values = {
    chambers: (
      <FormattedList
        type="conjunction"
        value={props.chambers.map(({ applicationCount, chamber }) => (
          <PoolLink key={chamber.id} to={props.poolPathOf(chamber.id)}>
            <FormattedMessage
              defaultMessage="{count}<sr>{count, plural, one { candidature} other { candidatures}}</sr> pour la {chamber}"
              values={{
                chamber: lowerFirst(chamber.label),
                count: applicationCount,
                sr: (chunks) => <span className="fr-sr-only">{chunks}</span>,
              }}
            />
          </PoolLink>
        ))}
      />
    ),
    count: props.chambers.reduce((total, { applicationCount }) => total + applicationCount, 0),
  };

  return props.besideProfiledPosts ? (
    <FormattedMessage
      defaultMessage="{count} candidatures en cours pour les postes non profilés dont {chambers}"
      values={values}
    />
  ) : (
    <FormattedMessage defaultMessage="{count} candidatures en cours dont {chambers}" values={values} />
  );
}

function PoolCount(props: { children: ReactNode; count: number; to: string | null }) {
  const id = useId();
  const count = (
    <FormattedMessage
      defaultMessage="{count, plural, =0 {Aucune candidature en cours} one {# candidature en cours} other {# candidatures en cours}}"
      values={{ count: props.count }}
    />
  );

  return (
    <span id={id}>
      {props.to ? (
        // two pools can have the same count: the post they are for tells the links apart
        <PoolLink labelledBy={id} to={props.to}>
          {count}
        </PoolLink>
      ) : (
        <span className="font-bold">{count}</span>
      )}{' '}
      {props.children}
    </span>
  );
}

function PoolLink(props: { children: ReactNode; labelledBy?: string; to: string }) {
  return (
    <Link
      aria-labelledby={props.labelledBy}
      className="fr-link fr-link--sm font-bold!"
      state={FROM_PARENT}
      to={props.to}
    >
      {props.children}
    </Link>
  );
}

/** a precision describes duties over a few lines: the banner keeps one */
function Precision(props: { children: string }) {
  return (
    <span className="inline-block max-w-[min(100%,42rem)] truncate align-bottom" title={props.children}>
      {props.children}
    </span>
  );
}

function lowerFirst(label: string) {
  return label.charAt(0).toLowerCase() + label.slice(1);
}
