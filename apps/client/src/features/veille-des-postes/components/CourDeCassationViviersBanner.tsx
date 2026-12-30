import { type ReactNode, useId } from 'react';
import { FormattedList, FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import type { CourDeCassationChamber, CourDeCassationVivier } from '@queries/veille-des-postes.queries';

type ChamberCount = {
  candidatureCount: number;
  chamber: NonNullable<CourDeCassationVivier['chamber']>;
};

/**
 * counts the candidatures in progress for the fonction of the current tab whatever their appel. The chamber presidents have
 * one vivier per chamber and each profiled poste keeps its own apart from the vivier of the fonction
 */
export function CourDeCassationViviersBanner(props: {
  posteProfileVivierPathOf: (posteProfileId: string) => string;
  vivierPathOf: (chamber: CourDeCassationChamber | null) => string;
  viviers: CourDeCassationVivier[];
}) {
  const own = props.viviers.filter(({ posteProfile }) => !posteProfile);
  const candidatureCount = own.reduce((total, vivier) => total + vivier.candidatureCount, 0);
  const chambers = own.flatMap(({ candidatureCount, chamber }) =>
    chamber && candidatureCount > 0 ? [{ candidatureCount, chamber }] : [],
  );
  const postesProfiles = props.viviers.flatMap(({ candidatureCount, posteProfile }) =>
    posteProfile ? [{ candidatureCount, posteProfile }] : [],
  );

  const besidePostesProfiles = postesProfiles.length > 0;
  const posteCount =
    chambers.length > 0 ? (
      <ChambersCount
        besidePostesProfiles={besidePostesProfiles}
        chambers={chambers}
        key="fonction"
        vivierPathOf={props.vivierPathOf}
      />
    ) : (
      <VivierCount
        count={candidatureCount}
        key="fonction"
        to={candidatureCount > 0 ? props.vivierPathOf(null) : null}
      >
        {besidePostesProfiles ? (
          <FormattedMessage defaultMessage="pour les postes non profilés" />
        ) : (
          <FormattedMessage defaultMessage="pour ce poste" />
        )}
      </VivierCount>
    );
  const counts = [
    posteCount,
    ...postesProfiles.map(({ candidatureCount, posteProfile }) => (
      <VivierCount
        count={candidatureCount}
        key={posteProfile.id}
        to={props.posteProfileVivierPathOf(posteProfile.id)}
      >
        <FormattedMessage
          defaultMessage="pour le poste profilé {precision}"
          values={{ precision: <Precision>{posteProfile.precision}</Precision> }}
        />
      </VivierCount>
    )),
  ];
  const inOneSentence = chambers.length === 0 && postesProfiles.length === 1;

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
  besidePostesProfiles: boolean;
  chambers: ChamberCount[];
  vivierPathOf: (chamber: CourDeCassationChamber) => string;
}) {
  const [first, ...others] = props.chambers;
  if (first && others.length === 0) {
    const chamber = lowerFirst(first.chamber.label);

    return (
      <VivierCount count={first.candidatureCount} to={props.vivierPathOf(first.chamber.id)}>
        {props.besidePostesProfiles ? (
          <FormattedMessage
            defaultMessage="pour les postes non profilés de la {chamber}"
            values={{ chamber }}
          />
        ) : (
          <FormattedMessage defaultMessage="pour la {chamber}" values={{ chamber }} />
        )}
      </VivierCount>
    );
  }

  const values = {
    chambers: (
      <FormattedList
        type="conjunction"
        value={props.chambers.map(({ candidatureCount, chamber }) => (
          <VivierLink key={chamber.id} to={props.vivierPathOf(chamber.id)}>
            <FormattedMessage
              defaultMessage="{count}<sr>{count, plural, one { candidature} other { candidatures}}</sr> pour la {chamber}"
              values={{
                chamber: lowerFirst(chamber.label),
                count: candidatureCount,
                sr: (chunks) => <span className="fr-sr-only">{chunks}</span>,
              }}
            />
          </VivierLink>
        ))}
      />
    ),
    count: props.chambers.reduce((total, { candidatureCount }) => total + candidatureCount, 0),
  };

  return props.besidePostesProfiles ? (
    <FormattedMessage
      defaultMessage="{count} candidatures en cours pour les postes non profilés dont {chambers}"
      values={values}
    />
  ) : (
    <FormattedMessage defaultMessage="{count} candidatures en cours dont {chambers}" values={values} />
  );
}

function VivierCount(props: { children: ReactNode; count: number; to: string | null }) {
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
        // two viviers can have the same count: the poste they are for tells the links apart
        <VivierLink labelledBy={id} to={props.to}>
          {count}
        </VivierLink>
      ) : (
        <span className="font-bold">{count}</span>
      )}{' '}
      {props.children}
    </span>
  );
}

function VivierLink(props: { children: ReactNode; labelledBy?: string; to: string }) {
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
