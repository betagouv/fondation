import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import Tag from '@codegouvfr/react-dsfr/Tag';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';
import type { AppelACandidatures } from '@queries/appels-a-candidatures.queries';

import { GuidelinesAdaptationBadge } from './GuidelinesAdaptationBadge';
import { ProfiledBadge, ProfiledPositionBadge } from './ProfiledPositionBadge';

type Target = {
  badge: ReactNode;
  id: string;
  /** the full name the lists read: "Conseiller (profilé)" */
  label: string;
  shortLabel?: string;
  /** what the tag shows beside its badges: "Conseiller" */
  title?: string;
};

export function targetsShownOf(appel: Pick<AppelACandidatures, 'targetJuridictions'>): number {
  return appel.targetJuridictions.length > 0 ? 10 : 5;
}

/** a general appel targets whole types of juridiction: its label stands for them */
export function appelTargetsOf(
  appel: Pick<
    AppelACandidatures,
    'guidelinesAdaptations' | 'targetJuridictions' | 'targetLabel' | 'targetPositions'
  >,
  options: { precisionsInBadges: boolean },
): Target[] {
  if (appel.targetPositions.length > 0)
    return appel.targetPositions.map(({ adaptsGuidelines, id, label, precision, profiled, title }) => ({
      badge: (adaptsGuidelines || profiled) && (
        <>
          {adaptsGuidelines && <GuidelinesAdaptationBadge />}
          {profiled &&
            (options.precisionsInBadges ? (
              <ProfiledPositionBadge precision={precision} />
            ) : (
              <ProfiledBadge />
            ))}
        </>
      ),
      id,
      label,
      title,
    }));
  if (appel.targetJuridictions.length > 0)
    return appel.targetJuridictions.map(({ id, label, shortLabel }) => ({
      badge: appel.guidelinesAdaptations.some((adaptation) => adaptation.id === id) && (
        <GuidelinesAdaptationBadge />
      ),
      id,
      label,
      shortLabel,
    }));
  return [{ badge: false, id: 'all', label: appel.targetLabel }];
}

function TargetLabel(props: { target: Target }) {
  const { label, shortLabel, title } = props.target;
  if (title) return title;
  return shortLabel ? (
    <>
      <span aria-hidden>{shortLabel}</span>
      <span className="fr-sr-only">{label}</span>
    </>
  ) : (
    label
  );
}

function TargetTag(props: { small?: boolean; target: Target }) {
  const { badge } = props.target;
  return badge ? (
    // a div rather than the paragraph of the DSFR tag since the tooltip holds a block
    <div className={clsx(cx('fr-tag', props.small && 'fr-tag--sm'), 'gap-1.5')}>
      {badge}
      <TargetLabel target={props.target} />
    </div>
  ) : (
    <Tag small={props.small}>
      <TargetLabel target={props.target} />
    </Tag>
  );
}

/** the count of the others sticks to the last tag so it never stands alone on a line */
export function TargetTags(props: {
  others?: readonly Target[];
  small?: boolean;
  targets: readonly Target[];
}) {
  const { formatList } = useIntl();
  const last = props.targets.length - 1;
  const others = props.others ?? [];
  return (
    <ul className={props.small ? 'm-0 flex list-none flex-wrap gap-1 p-0' : 'fr-tags-group -mb-2'}>
      {props.targets.map((target, index) => (
        <li
          className={clsx(props.small && 'p-0', index === last && others.length > 0 && 'flex gap-1')}
          key={target.id}
        >
          <TargetTag small={props.small} target={target} />
          {index === last && others.length > 0 ? (
            // the bubble shows the short labels while assistive technologies read the full ones in the tag
            <Tooltip
              focusable
              isVisualOnly
              label={formatList(
                others.map(({ label, shortLabel }) => shortLabel ?? label),
                { type: 'conjunction' },
              )}
            >
              <Tag small={props.small}>
                <span aria-hidden>+{others.length}</span>
                <span className="fr-sr-only">
                  <FormattedMessage
                    defaultMessage="{count, plural, one {et # autre} other {et # autres}} : {labels}"
                    values={{
                      count: others.length,
                      labels: formatList(
                        others.map(({ label }) => label),
                        { type: 'conjunction' },
                      ),
                    }}
                  />
                </span>
              </Tag>
            </Tooltip>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
