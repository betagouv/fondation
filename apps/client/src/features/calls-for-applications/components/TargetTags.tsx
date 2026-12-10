import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import Tag from '@codegouvfr/react-dsfr/Tag';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';
import type { CallForApplications } from '@queries/calls-for-applications.queries';

import { GuidelinesAdaptationBadge } from './GuidelinesAdaptationBadge';
import { ProfiledBadge, ProfiledPositionBadge } from './ProfiledPositionBadge';

type Target = { badge: ReactNode; id: string; label: string; shortLabel?: string };

export function targetsShownOf(call: Pick<CallForApplications, 'targetCourts'>): number {
  return call.targetCourts.length > 0 ? 10 : 5;
}

/** a general call targets whole types of court: its label stands for them */
export function callTargetsOf(
  call: Pick<
    CallForApplications,
    | 'guidelinesAdaptations'
    | 'guidelinesAdaptedPositions'
    | 'profiledPositions'
    | 'targetCourts'
    | 'targetLabel'
    | 'targetPositions'
  >,
  options: { precisionsInBadges: boolean },
): Target[] {
  if (call.targetPositions.length > 0)
    return call.targetPositions.map(({ id, label }) => {
      const profiled = call.profiledPositions.find(({ position }) => position.id === id);
      const adapted = call.guidelinesAdaptedPositions.some((position) => position.id === id);
      return {
        badge: (adapted || profiled) && (
          <>
            {adapted && <GuidelinesAdaptationBadge />}
            {profiled &&
              (options.precisionsInBadges ? (
                <ProfiledPositionBadge precision={profiled.precision} />
              ) : (
                <ProfiledBadge />
              ))}
          </>
        ),
        id,
        label,
      };
    });
  if (call.targetCourts.length > 0)
    return call.targetCourts.map(({ id, label, shortLabel }) => ({
      badge: call.guidelinesAdaptations.some((adaptation) => adaptation.id === id) && (
        <GuidelinesAdaptationBadge />
      ),
      id,
      label,
      shortLabel,
    }));
  return [{ badge: false, id: 'all', label: call.targetLabel }];
}

function TargetLabel(props: { target: Target }) {
  const { label, shortLabel } = props.target;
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
