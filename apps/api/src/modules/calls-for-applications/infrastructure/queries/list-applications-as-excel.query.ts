import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { frenchDate } from '../../../../utils/french-date';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { type Sheet, Spreadsheet } from '../../../framework/files';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import {
  HEADED_BY_CSM_JURIDICTION_TYPE_IDS,
  isOpenJuridictionHeadedByCsm,
} from '../../../shared/juridiction';
import {
  callForApplicationsHeadingOf,
  callForApplicationsTypeInSentenceOf,
} from '../../domain/call-for-applications';
import { type ExportedRow, exportedApplicationsOf } from '../../domain/exported-applications';
import { applicationStateOf, listedStatusOf, magistratStatusOf } from '../../domain/listed-application';
import { appliedPostsOf, type CallPostGroup, callSheetGroupsOf } from '../../domain/targeted-posts';
import { APPLICATION_MAGISTRAT_SELECT } from '../application-magistrat';

const JURIDICTION_SELECT = {
  codejur: true,
  libelle: true,
  typeJur: true,
  ville_jur: true,
} satisfies Prisma.JuridictionSelect;

/** a tab name holds 31 characters at most: "Premier président de cour d'appel" would be cut */
const SHEET_NAMES = {
  ALL: 'Candidatures',
  FIRST_PRESIDENT: 'Premiers présidents',
  PRESIDENT: 'Présidents',
} as const satisfies Record<CallPostGroup, string>;

type ExportedApplication = {
  closedOn: DateOnly | null;
  id: string;
  lolfiId: string;
  magistrat: { firstName: string; lastName: string };
  magistratStatus: string;
  modifiedOn: DateOnly | null;
  name: string;
  postId: string;
  status: string;
  submittedAt: Date;
  withdrawnOn: DateOnly | null;
};

type Row = ExportedRow<ExportedApplication>;

@Injectable()
export class ListApplicationsAsExcelQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(query: { callId: string }): Promise<StreamableFile> {
    const now = this.clock.now();
    const { appliedJuridictions, call, openJuridictions } = await this.db.withTransaction(async () => {
      const call = await this.db.tx.callForApplications.findUnique({
        select: {
          applications: {
            select: {
              changedAt: true,
              id: true,
              juridictionId: true,
              magistrat: { select: APPLICATION_MAGISTRAT_SELECT },
              magistratStatus: true,
              position: true,
              positionChamber: true,
              positionPrecision: true,
              positionProfiled: true,
              replacedAt: true,
              status: true,
              submittedAt: true,
              targetPositionId: true,
            },
          },
          publishedOn: true,
          targetJuridictions: {
            select: { adaptsGuidelines: true, juridiction: { select: JURIDICTION_SELECT } },
          },
          targetJuridictionTypes: { select: { type: true } },
          targetPositions: {
            orderBy: { rank: 'asc' },
            select: {
              adaptsGuidelines: true,
              chamber: true,
              id: true,
              position: true,
              precision: true,
              profiled: true,
              profiledPostId: true,
            },
          },
          type: true,
        } satisfies Prisma.CallForApplicationsSelect,
        where: { id: query.callId },
      });
      if (!call) throw new NotFoundException();

      return {
        appliedJuridictions: await this.db.tx.juridiction.findMany({
          select: JURIDICTION_SELECT satisfies Prisma.JuridictionSelect,
          where: { codejur: { in: call.applications.flatMap(({ juridictionId }) => juridictionId ?? []) } },
        }),
        call,
        openJuridictions:
          call.type === 'GENERAL'
            ? (
                await this.db.tx.juridiction.findMany({
                  select: { ...JURIDICTION_SELECT, dateSuppression: true } satisfies Prisma.JuridictionSelect,
                  where: { typeJur: { in: [...HEADED_BY_CSM_JURIDICTION_TYPE_IDS] } },
                })
              ).filter((juridiction) => isOpenJuridictionHeadedByCsm(juridiction, now))
            : [],
      };
    });

    const today = DateOnly.fromInstantInParis(now);
    const groups = callSheetGroupsOf(
      {
        targetJuridictions: call.targetJuridictions.map(({ adaptsGuidelines, juridiction }) => ({
          ...juridiction,
          adaptsGuidelines,
        })),
        targetJuridictionTypes: call.targetJuridictionTypes.map(({ type }) => type),
        targetPositions: call.targetPositions,
        type: call.type,
      },
      openJuridictions,
      appliedPostsOf(call.applications, appliedJuridictions, today),
    );
    const applications = call.applications.flatMap((application): ExportedApplication[] => {
      const postId = application.juridictionId ?? application.targetPositionId;
      if (!postId) return [];
      const { closedOn, modifiedOn, status, withdrawnOn } = applicationStateOf(
        application,
        DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate),
        today,
      );
      return [
        {
          closedOn,
          id: application.id,
          lolfiId: application.magistrat.externalId,
          magistrat: application.magistrat,
          magistratStatus: magistratStatusOf(application.magistratStatus).label,
          modifiedOn,
          name: magistratFullName(application.magistrat),
          postId,
          status: listedStatusOf(status.id).label,
          submittedAt: application.submittedAt,
          withdrawnOn,
        },
      ];
    });
    const publishedOn = DateOnly.fromOptionalUtcDate(call.publishedOn);
    const heading = callForApplicationsHeadingOf(call.type);
    const sheetOf = (group: CallPostGroup, rows: readonly Row[]): Sheet =>
      Spreadsheet.sheet<Row>({
        columns: [
          { label: 'Poste', required: true, type: 'longText', valueOf: ({ post }) => post, width: 64 },
          {
            label: 'Identifiant',
            type: 'text',
            valueOf: ({ application }) => application.lolfiId,
            width: 14,
          },
          {
            label: 'Magistrat',
            type: 'longText',
            valueOf: ({ application }) => application.name,
            width: 40,
          },
          {
            label: 'Date de candidature',
            type: 'date',
            valueOf: ({ application }) => DateOnly.fromInstantInParis(application.submittedAt),
            width: 14,
          },
          {
            label: 'Modifiée le',
            type: 'date',
            valueOf: ({ application }) => application.modifiedOn,
            width: 14,
          },
          { label: 'Statut', type: 'text', valueOf: ({ application }) => application.status, width: 12 },
          {
            label: 'Retirée ou close le',
            type: 'date',
            valueOf: ({ application }) => application.withdrawnOn ?? application.closedOn,
            width: 14,
          },
          {
            label: 'Statut du magistrat',
            type: 'text',
            valueOf: ({ application }) => application.magistratStatus,
            width: 20,
          },
        ],
        count: { one: 'candidature', other: 'candidatures' },
        emptyText: applications.length
          ? 'Aucune candidature à ces postes'
          : 'L’appel n’a reçu aucune candidature',
        name: SHEET_NAMES[group],
        rows,
        title: {
          context: publishedOn ? `${heading} publié le ${frenchDate(publishedOn)}` : heading,
          subject: 'Candidatures',
        },
      });
    const [first, ...others] = exportedApplicationsOf(groups, applications).map(({ id, rows }) =>
      sheetOf(id, rows),
    );

    return this.spreadsheet.toFile({
      fileName: [
        'candidatures',
        'AAC',
        callForApplicationsTypeInSentenceOf(call.type),
        // the date of publication tells apart two calls of the same type; the file then ends with the date of its export
        ...(publishedOn ? ['du', publishedOn.toDate().toISOString().slice(0, 10), 'exporté le'] : []),
      ],
      // every call targets a post, but a general call finds none in a copy of LOLFI without any open juridiction
      sheets: first ? [first, ...others] : [sheetOf('ALL', [])],
    });
  }
}
