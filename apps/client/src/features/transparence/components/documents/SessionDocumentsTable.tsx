import Badge, { type BadgeProps } from '@codegouvfr/react-dsfr/Badge';
import {
  createColumnHelper,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type CellContext,
} from '@tanstack/react-table';
import clsx from 'clsx';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link, useLocation } from 'react-router';

import { useSystemUpdateCauses } from '@/features/documents/hooks/useSystemUpdateCauses';
import { PresentationMoment } from '@/shared/components/presentation-moment';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { DataTable } from '@/shared/ui/data-table';
import { compareDateOnly, formatLongDateOnly, type PlainDateOnly } from '@/utils/date-only.util';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { whoWrote } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';

import {
  sessionDocumentGroupState,
  sessionDocumentStates,
  type OrdreDuJourDocument,
  type OfficialReportDocument,
  type SessionDocument,
  type SessionDocumentGroup,
  type SessionDocumentGroupState,
} from './session-document-groups';

export type { SessionDocument } from './session-document-groups';

type SessionMeeting = {
  id: string;
  meetingDate: PlainDateOnly;
  officialReport: OfficialReportDocument | undefined;
  ordreDuJour: OrdreDuJourDocument | undefined;
  state: SessionDocumentGroupState | null;
};

const h = createColumnHelper<SessionMeeting>();

export const SessionDocumentsTableContext = createContext<{
  actions?: (doc: SessionDocument) => ReactNode;
  currentUserId?: string;
  newOfficialReport?: (ordreDuJour: OrdreDuJourDocument) => ReactNode;
  officialReports?: ReadonlyMap<string, OfficialReportDocument>;
  renderName?: (doc: SessionDocument) => ReactNode;
  returnPath?: string;
  states?: ReadonlyMap<string, SessionDocumentGroupState>;
}>({});

function toSessionMeeting(group: SessionDocumentGroup): SessionMeeting {
  const ordreDuJour = group.find((doc): doc is OrdreDuJourDocument => doc.type === 'ordreDuJour');
  const officialReport = group.find((doc): doc is OfficialReportDocument => doc.type === 'officialReport');
  const [first] = group;

  return {
    id: first.id,
    // the report takes its meeting date from its ordre du jour, but can be moved away from it by hand
    meetingDate: (ordreDuJour ?? first).meetingDate,
    officialReport,
    ordreDuJour,
    state: sessionDocumentGroupState(group),
  };
}

function Moment(props: { at: string }) {
  const dateAndTime = useDateAndTime();

  return (
    <span className="whitespace-nowrap">
      <FormattedMessage defaultMessage="{date} à {time}" values={dateAndTime(props.at)} />
    </span>
  );
}

/** a gesture whose author is unknown, the application or a person since gone, keeps only its date */
function useAuthorship() {
  const { currentUserId } = useContext(SessionDocumentsTableContext);

  return (moment: ReactNode, by: SessionDocument['createdBy']) => ({
    author: by?.name,
    moment,
    who: whoWrote({ currentUserId, writer: by }),
  });
}

function StatusBadge(props: { children: NonNullable<ReactNode>; severity: BadgeProps['severity'] }) {
  return (
    <Badge as="span" className="rounded-full" noIcon severity={props.severity} small>
      {props.children}
    </Badge>
  );
}

function DocumentStatus(props: { doc: SessionDocument }) {
  const { doc } = props;

  if (!doc.validatedAt) {
    return (
      <StatusBadge severity="new">
        <FormattedMessage defaultMessage="brouillon" />
      </StatusBadge>
    );
  }

  if (doc.draftChangesBy) {
    // the "Validé le" line underneath tells these changes sit on top of a validated version
    return (
      <StatusBadge severity="info">
        <FormattedMessage defaultMessage="modifications en cours" />
      </StatusBadge>
    );
  }

  return (
    <StatusBadge severity="success">
      <FormattedMessage defaultMessage="validé" />
    </StatusBadge>
  );
}

function OrdreDuJourPresentationStatus(props: { doc: SessionDocument }) {
  const { doc } = props;
  // a presented ordre du jour shows only its "Restitué le" trace underneath
  if (doc.type !== 'ordreDuJour' || doc.presentation?.status !== 'TO_PRESENT') return null;

  return (
    <StatusBadge severity="new">
      <FormattedMessage defaultMessage="À restituer" />
    </StatusBadge>
  );
}

function OrdreDuJourPresentationTrace(props: { doc: SessionDocument }) {
  const authorship = useAuthorship();
  const { returnPath } = useContext(SessionDocumentsTableContext);
  const { doc } = props;
  if (doc.type !== 'ordreDuJour' || doc.presentation?.status !== 'PRESENTED') return null;

  const { by, date, endTime, planId } = doc.presentation;

  return (
    // a link inside a line of text reads smaller than the text around it at the same size
    <Trace className="text-[12.2px]">
      <FormattedMessage
        defaultMessage="Restitué dans <notice>la notice</notice> du {moment}{who, select, self { par vous} someone { par {author}} other {}}"
        values={{
          ...authorship(<PresentationMoment date={date} endTime={endTime} />, by),
          notice: (chunks) => (
            <Link
              className="text-(--text-action-high-blue-france)"
              state={{ returnPath }}
              to={generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_PREVIEW, { planId })}
            >
              {chunks}
            </Link>
          ),
        }}
      />
    </Trace>
  );
}

function OutdatedDocument(props: { state: SessionDocumentGroupState | undefined }) {
  if (props.state !== 'outdatedOfficialReport' && props.state !== 'outdatedOrdreDuJour') return null;

  return (
    <Badge as="span" className="rounded-full" severity="warning" small>
      <FormattedMessage defaultMessage="À vérifier" />
    </Badge>
  );
}

function Trace(props: { children: ReactNode; className?: string }) {
  return (
    <span className={clsx(props.className ?? 'text-xs', 'text-(--text-mention-grey)')}>{props.children}</span>
  );
}

function SessionDocumentItem(props: { doc: SessionDocument }) {
  const { actions, renderName, states } = useContext(SessionDocumentsTableContext);
  const authorship = useAuthorship();
  const systemUpdateCauses = useSystemUpdateCauses();
  const { doc } = props;

  return (
    <div className="flex w-full min-w-0 items-start justify-between gap-4 py-4">
      <div className="flex min-w-0 flex-col items-start gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0">{renderName?.(doc) ?? doc.name}</div>
          <DocumentStatus doc={doc} />
          <OrdreDuJourPresentationStatus doc={doc} />
          <OutdatedDocument state={states?.get(doc.id)} />
        </div>
        {/* the file name carries no time, so two documents of the same day are told apart here */}
        <Trace>
          <FormattedMessage
            defaultMessage="Créé le {moment}{who, select, self { par vous} someone { par {author}} other {}}"
            values={authorship(<Moment at={doc.createdAt} />, doc.createdBy)}
          />
        </Trace>
        {doc.validatedAt && (
          <Trace>
            <FormattedMessage
              defaultMessage="Validé le {moment}{who, select, self { par vous} someone { par {author}} other {}}"
              values={authorship(<Moment at={doc.validatedAt} />, doc.validatedBy)}
            />
          </Trace>
        )}
        <OrdreDuJourPresentationTrace doc={doc} />
        {doc.draftUpdate && (
          <Trace>
            {doc.draftUpdate.origin === 'SYSTEM' ? (
              <FormattedMessage
                defaultMessage="{count, plural, =0 {Mis à jour automatiquement le {moment}} =1 {Mis à jour automatiquement le {moment} suite {causes}} other {Mis à jour automatiquement suite {causes}, la dernière fois le {moment}}}"
                values={{
                  causes: systemUpdateCauses(doc.draftUpdate.causes),
                  count: doc.draftUpdate.causes.length,
                  moment: <Moment at={doc.draftUpdate.at} />,
                }}
              />
            ) : (
              <FormattedMessage
                defaultMessage="Modifié le {moment}{who, select, self { par vous} someone { par {author}} other {}}"
                values={authorship(<Moment at={doc.draftUpdate.at} />, doc.draftUpdate.by)}
              />
            )}
          </Trace>
        )}
      </div>
      {actions?.(doc)}
    </div>
  );
}

function MeetingDateCell(props: CellContext<SessionMeeting, PlainDateOnly>) {
  return formatLongDateOnly(props.getValue());
}

function OrdreDuJourCell(props: CellContext<SessionMeeting, unknown>) {
  const { ordreDuJour } = props.row.original;
  return ordreDuJour ? <SessionDocumentItem doc={ordreDuJour} /> : null;
}

function OfficialReportCell(props: CellContext<SessionMeeting, unknown>) {
  const { newOfficialReport } = useContext(SessionDocumentsTableContext);
  const { ordreDuJour, officialReport, state } = props.row.original;

  if (officialReport) return <SessionDocumentItem doc={officialReport} />;
  if (state !== 'awaitingOfficialReport') return null;

  return (
    <div className="flex w-full flex-col items-center gap-3 py-4">
      <StatusBadge severity="error">
        <FormattedMessage defaultMessage="pv attendu" />
      </StatusBadge>
      {ordreDuJour && newOfficialReport?.(ordreDuJour)}
    </div>
  );
}

export function SessionDocumentsTable(props: {
  actions?: (doc: SessionDocument) => ReactNode;
  groups: readonly SessionDocumentGroup[];
  newOfficialReport?: (ordreDuJour: OrdreDuJourDocument) => ReactNode;
  renderName?: (doc: SessionDocument) => ReactNode;
  scrollsWithPage?: boolean;
}) {
  const { formatMessage } = useIntl();
  const { actions, groups, newOfficialReport, renderName } = props;

  const data = useMemo(() => groups.map(toSessionMeeting), [groups]);
  const states = useMemo(() => sessionDocumentStates(groups), [groups]);

  const officialReports = useMemo(
    () =>
      new Map(
        data.flatMap(({ ordreDuJour, officialReport }) =>
          ordreDuJour && officialReport ? [[ordreDuJour.id, officialReport] as const] : [],
        ),
      ),
    [data],
  );

  const { user } = useUser();
  const currentUserId = user?.id;
  const { pathname, search } = useLocation();
  const returnPath = `${pathname}${search}`;

  const renderers = useMemo(
    () => ({ actions, currentUserId, newOfficialReport, officialReports, renderName, returnPath, states }),
    [actions, currentUserId, newOfficialReport, officialReports, renderName, returnPath, states],
  );

  const columns = useMemo(
    () => [
      h.accessor('meetingDate', {
        cell: MeetingDateCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Séance de restitution' }),
        meta: {
          cellBackground: () => 'bg-(--background-alt-grey)',
          cellClassName: () => 'border-r border-(--border-default-grey)',
          headerClassName: 'border-r border-(--border-default-grey)',
        },
        size: 200,
        sortingFn: (a, b) => compareDateOnly(a.original.meetingDate, b.original.meetingDate),
      }),

      h.display({
        cell: OrdreDuJourCell,
        header: formatMessage({ defaultMessage: 'Ordre du jour' }),
        id: 'ordreDuJour',
        meta: {
          cellClassName: () => 'border-r border-(--border-default-grey) py-0!',
          headerClassName: 'border-r border-(--border-default-grey)',
        },
        size: 520,
      }),

      h.display({
        cell: OfficialReportCell,
        header: formatMessage({ defaultMessage: 'Procès-verbal' }),
        id: 'officialReport',
        meta: { cellClassName: () => 'py-0!' },
        size: 520,
      }),
    ],
    [formatMessage],
  );

  const table = useReactTable({
    columns,
    data,
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    getSortedRowModel: getSortedRowModel(),
    initialState: { sorting: [{ desc: true, id: 'meetingDate' }] },
  });

  return (
    <SessionDocumentsTableContext.Provider value={renderers}>
      <DataTable
        ariaLabel={formatMessage({ defaultMessage: 'Documents de la session' })}
        emptyLabel={formatMessage({ defaultMessage: 'Aucun document' })}
        fluid
        scrollsWithPage={props.scrollsWithPage}
        table={table}
        unvirtualized
        visibleRows={props.scrollsWithPage ? undefined : 10}
      />
    </SessionDocumentsTableContext.Provider>
  );
}
