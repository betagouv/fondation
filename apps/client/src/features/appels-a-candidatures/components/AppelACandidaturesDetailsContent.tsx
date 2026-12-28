import Badge from '@codegouvfr/react-dsfr/Badge';
import { useRef, useState, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link, useNavigate } from 'react-router';

import { PinnedHeader } from '@/shared/components/pinned-header';
import { useBackThroughHistory } from '@/shared/hooks/useBackThroughHistory';
import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { useSecondBreadcrumbLinkOffset } from '@/shared/hooks/useSecondBreadcrumbLinkOffset';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { Collapse } from '@/shared/ui/collapse';
import { ExpandableText } from '@/shared/ui/expandable-text';
import { formatDateOnly } from '@/utils/date-only.util';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { FoundAppelACandidaturesDto } from '@api/types';

import { AppelACandidaturesActions } from './AppelACandidaturesActions';
import { AppelACandidaturesApplicationsExportButton } from './AppelACandidaturesApplicationsExportButton';
import {
  AddAppelACandidaturesAttachmentButton,
  AppelACandidaturesAttachments,
  AppelACandidaturesSignedDocument,
} from './AppelACandidaturesAttachments';
import { AppelACandidaturesChange } from './AppelACandidaturesChange';
import { AppelACandidaturesDocumentSection } from './AppelACandidaturesDocumentSection';
import { AppelACandidaturesStatusBadge } from './AppelACandidaturesStatusBadge';
import { PostApplications } from './PostApplications';
import { appelTargetsOf, TargetTags, targetsShownOf } from './TargetTags';

type Appel = FoundAppelACandidaturesDto['appel'];

function AppelACandidaturesSummary(props: { found: FoundAppelACandidaturesDto }) {
  const { appel, period } = props.found;
  const unset = <FormattedMessage defaultMessage="Non renseignée" />;
  const items: [ReactNode, ReactNode][] = [
    [
      <FormattedMessage defaultMessage="Date de publication" key="label" />,
      <span className="flex items-center gap-2" key="value">
        {appel.publishedOn ? formatDateOnly(appel.publishedOn) : unset}
        <AppelACandidaturesStatusBadge status={appel.status} />
      </span>,
    ],
    [
      <FormattedMessage defaultMessage="Date limite" key="label" />,
      <span className="flex items-center gap-2" key="value">
        {appel.deadline ? formatDateOnly(appel.deadline) : unset}
        {appel.deadline && (
          <Badge
            as="span"
            className="h-6 whitespace-nowrap"
            noIcon
            severity={period.id === 'ONGOING' ? 'info' : undefined}
            small
          >
            {period.label}
          </Badge>
        )}
      </span>,
    ],
    [<FormattedMessage defaultMessage="Créé le" key="label" />, formatDateOnly(appel.createdOn)],
    ...(appel.published
      ? [
          [
            <FormattedMessage defaultMessage="Publication confirmée le" key="label" />,
            <AppelACandidaturesChange change={appel.published} key="value" />,
          ] satisfies [ReactNode, ReactNode],
        ]
      : []),
    // once published the publication stands for the updates before it
    ...(appel.lastUpdate || !appel.published
      ? [
          [
            <FormattedMessage defaultMessage="Dernière mise à jour" key="label" />,
            <AppelACandidaturesChange change={appel.lastUpdate} key="value" />,
          ] satisfies [ReactNode, ReactNode],
        ]
      : []),
  ];

  return (
    <dl className="m-0 flex flex-wrap gap-x-10 gap-y-3 bg-(--background-alt-blue-france) px-6 py-4">
      {items.map(([label, value], index) => (
        <div key={index}>
          <dt className="text-sm text-(--text-mention-grey)">{label}</dt>
          <dd className="m-0 p-0 font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AppelACandidaturesHeader(props: {
  found: FoundAppelACandidaturesDto;
  list: string;
  titleOffset: number;
}) {
  const navigate = useNavigate();
  const { onBackLinkClick } = useBackThroughHistory();
  const { appel, heading, title } = props.found;

  return (
    <div className="flex items-start">
      <div className="fr-pr-8v min-w-fit shrink-0" style={{ width: props.titleOffset || undefined }}>
        <Link
          className="fr-link fr-link--icon-left fr-icon-arrow-left-line"
          onClick={onBackLinkClick}
          to={props.list}
        >
          <FormattedMessage defaultMessage="Retour" />
        </Link>
      </div>
      <div className="flex min-w-0 flex-1 basis-80 flex-col">
        <Collapse>
          <p className="fr-mb-0 fr-text--lg pb-3 font-medium text-(--text-title-blue-france)">{heading}</p>
        </Collapse>
        <h1 className="fr-h4 fr-mb-0 max-w-3xl">{title}</h1>
        {appel.comment && (
          <Collapse>
            <div className="pt-3">
              <ExpandableText className="text-sm" text={appel.comment} />
            </div>
          </Collapse>
        )}
      </div>
      <div className="ml-6 shrink-0">
        <AppelACandidaturesActions
          appel={appel}
          onDeleted={() => void navigate(props.list, { replace: true, state: { focusTitle: true } })}
          withText
        />
      </div>
    </div>
  );
}

function AppelACandidaturesCard(props: {
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  title: ReactNode;
}) {
  return (
    <section
      className={`flex flex-col gap-4 border border-solid border-(--border-default-grey) bg-(--background-default-grey) p-6 ${props.className ?? ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="fr-h6 fr-mb-0">{props.title}</h2>
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

function AppelACandidaturesTargets(props: { appel: Appel }) {
  const { appel } = props;
  const [showsAll, setShowsAll] = useState(false);
  const items = appelTargetsOf(appel, { precisionsInBadges: false });
  const count = appel.targetJuridictions.length + appel.targetPositions.length;
  const shown = targetsShownOf(appel);
  // a precision stays optional until the document prints it: an empty one says nothing
  const precisions = appel.targetPositions.filter(({ precision }) => precision);

  return (
    <AppelACandidaturesCard
      title={
        count === 0 ? (
          <FormattedMessage defaultMessage="Cibles" />
        ) : (
          <FormattedMessage defaultMessage="Cibles ({count})" values={{ count }} />
        )
      }
    >
      <div className="flex flex-col gap-4">
        <TargetTags targets={showsAll ? items : items.slice(0, shown)} />
        {items.length > shown && (
          <button
            aria-expanded={showsAll}
            className={`fr-link fr-link--sm fr-link--icon-right self-start ${showsAll ? 'fr-icon-arrow-up-s-line' : 'fr-icon-arrow-down-s-line'}`}
            onClick={() => setShowsAll(!showsAll)}
            type="button"
          >
            {showsAll ? (
              <FormattedMessage defaultMessage="Réduire" />
            ) : (
              <FormattedMessage
                defaultMessage="{count, plural, one {Voir l'autre} other {Voir les # autres}}"
                values={{ count: items.length - shown }}
              />
            )}
          </button>
        )}
        {precisions.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {precisions.map(({ id, precision, precisionLabel }) => (
              <li
                className="border-0 border-l-4 border-solid border-(--border-action-high-blue-france) pl-4"
                key={id}
              >
                <p className="fr-mb-0 text-xs text-(--text-mention-grey)">{precisionLabel}</p>
                <p className="fr-mb-0 text-sm">{precision}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppelACandidaturesCard>
  );
}

export function AppelACandidaturesDetailsContent(props: { found: FoundAppelACandidaturesDto }) {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const barRef = useRef<HTMLDivElement>(null);
  const titleOffset = useSecondBreadcrumbLinkOffset(barRef);
  const { appel, period, title } = props.found;
  const list =
    period.id === 'PAST'
      ? ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_PAST
      : ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING;

  return (
    <PinnedHeader
      bar={
        <div className="fr-container fr-pt-8v fr-pb-6v flex flex-col" ref={barRef}>
          <Collapse>
            <div className="pb-6">
              <Breadcrumb
                ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane de l'appel à candidatures" })}
                breadcrumb={{
                  currentPageLabel: title,
                  segments: [
                    ...breadcrumbRoot,
                    { label: formatMessage({ defaultMessage: 'Appels à candidatures' }), to: list },
                  ],
                }}
                className="fr-my-0"
                id="appel-a-candidatures-breadcrumb"
              />
            </div>
          </Collapse>
          <AppelACandidaturesHeader found={props.found} list={list} titleOffset={titleOffset} />
          <div className="pt-6">
            <AppelACandidaturesSummary found={props.found} />
          </div>
        </div>
      }
      className="grow"
      pinnedBarClassName="border-0 border-b border-solid border-(--border-default-grey)"
    >
      <div className="fr-container fr-pt-4v fr-pb-8v grid gap-6 lg:grid-cols-2">
        <AppelACandidaturesTargets appel={appel} />
        <AppelACandidaturesCard
          action={<AddAppelACandidaturesAttachmentButton appel={appel} />}
          title={<FormattedMessage defaultMessage="Documents" />}
        >
          <div className="mt-2 flex flex-col gap-4 bg-(--background-alt-grey) p-4">
            <AppelACandidaturesDocumentSection
              appel={appel}
              name={props.found.heading}
              signatories={props.found.signatories}
            />
            <AppelACandidaturesSignedDocument appel={appel} />
          </div>
          <AppelACandidaturesAttachments appel={appel} />
        </AppelACandidaturesCard>
        <AppelACandidaturesCard
          action={<AppelACandidaturesApplicationsExportButton appel={appel} />}
          className="lg:col-span-2"
          title={
            appel.canListApplications ? (
              <FormattedMessage
                defaultMessage="Candidatures reçues ({total, plural, =0 {0} other {{active, plural, one {# active} other {# actives}}{inactive, plural, =0 {} other { sur {total, number}}}}})"
                values={{
                  active: appel.activeApplicationCount,
                  inactive: props.found.applicationCount - appel.activeApplicationCount,
                  total: props.found.applicationCount,
                }}
              />
            ) : (
              <FormattedMessage defaultMessage="Candidatures reçues" />
            )
          }
        >
          {appel.canListApplications ? (
            <PostApplications appelId={appel.id} />
          ) : (
            <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
              <FormattedMessage defaultMessage="Aucune candidature : l'appel n'est pas encore publié" />
            </p>
          )}
        </AppelACandidaturesCard>
      </div>
    </PinnedHeader>
  );
}
