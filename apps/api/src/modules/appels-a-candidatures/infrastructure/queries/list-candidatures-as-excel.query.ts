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
  appelACandidaturesHeadingOf,
  appelACandidaturesTypeInSentenceOf,
} from '../../domain/appel-a-candidatures';
import { type ExportedRow, exportedCandidaturesOf } from '../../domain/exported-candidatures';
import { candidatureStateOf, listedStatusOf, magistratStatusOf } from '../../domain/listed-candidature';
import { appliedPostesOf, type AppelPosteGroup, appelSheetGroupsOf } from '../../domain/targeted-postes';
import { CANDIDATURE_MAGISTRAT_SELECT } from '../candidature-magistrat';

const JURIDICTION_SELECT = {
  codejur: true,
  libelle: true,
  typeJur: true,
  ville_jur: true,
} satisfies Prisma.JuridictionSelect;

/** a tab name holds 31 characters at most: "Premier président de cour d'appel" would be cut */
const SHEET_NAMES = {
  ALL: 'Candidatures',
  PREMIER_PRESIDENT: 'Premiers présidents',
  PRESIDENT: 'Présidents',
} as const satisfies Record<AppelPosteGroup, string>;

type ExportedCandidature = {
  closedOn: DateOnly | null;
  id: string;
  lolfiId: string;
  magistrat: { firstName: string; lastName: string };
  magistratComment: string | null;
  magistratStatus: string;
  modifiedOn: DateOnly | null;
  name: string;
  posteId: string;
  sgComment: string | null;
  status: string;
  submittedAt: Date;
  withdrawnOn: DateOnly | null;
};

type Row = ExportedRow<ExportedCandidature>;

@Injectable()
export class ListCandidaturesAsExcelQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(query: { appelId: string }): Promise<StreamableFile> {
    const now = this.clock.now();
    const { appel, appliedJuridictions, openJuridictions } = await this.db.withTransaction(async () => {
      const appel = await this.db.tx.appelACandidatures.findUnique({
        select: {
          candidatures: {
            select: {
              changedAt: true,
              comment: true,
              fonction: true,
              id: true,
              juridictionId: true,
              magistrat: { select: CANDIDATURE_MAGISTRAT_SELECT },
              magistratStatus: true,
              posteChambre: true,
              postePrecision: true,
              posteProfiled: true,
              replacedAt: true,
              sgComment: { select: { comment: true } },
              status: true,
              submittedAt: true,
              targetPosteId: true,
            },
          },
          publishedOn: true,
          targetJuridictions: {
            select: { adaptsLignesDirectricesDeGestion: true, juridiction: { select: JURIDICTION_SELECT } },
          },
          targetJuridictionTypes: { select: { type: true } },
          targetPostes: {
            orderBy: { rank: 'asc' },
            select: {
              adaptsLignesDirectricesDeGestion: true,
              chambre: true,
              fonction: true,
              id: true,
              posteProfileId: true,
              precision: true,
              profiled: true,
            },
          },
          type: true,
        } satisfies Prisma.AppelACandidaturesSelect,
        where: { id: query.appelId },
      });
      if (!appel) throw new NotFoundException();

      return {
        appel,
        appliedJuridictions: await this.db.tx.juridiction.findMany({
          select: JURIDICTION_SELECT satisfies Prisma.JuridictionSelect,
          where: { codejur: { in: appel.candidatures.flatMap(({ juridictionId }) => juridictionId ?? []) } },
        }),
        openJuridictions:
          appel.type === 'GENERAL'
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
    const groups = appelSheetGroupsOf(
      {
        targetJuridictions: appel.targetJuridictions.map(
          ({ adaptsLignesDirectricesDeGestion, juridiction }) => ({
            ...juridiction,
            adaptsLignesDirectricesDeGestion,
          }),
        ),
        targetJuridictionTypes: appel.targetJuridictionTypes.map(({ type }) => type),
        targetPostes: appel.targetPostes,
        type: appel.type,
      },
      openJuridictions,
      appliedPostesOf(appel.candidatures, appliedJuridictions, today),
    );
    const candidatures = appel.candidatures.flatMap((candidature): ExportedCandidature[] => {
      const posteId = candidature.juridictionId ?? candidature.targetPosteId;
      if (!posteId) return [];
      const { closedOn, modifiedOn, status, withdrawnOn } = candidatureStateOf(
        candidature,
        DateOnly.fromOptionalUtcDate(candidature.magistrat.nominationDate),
        today,
      );
      return [
        {
          closedOn,
          id: candidature.id,
          lolfiId: candidature.magistrat.externalId,
          magistrat: candidature.magistrat,
          magistratComment: candidature.comment,
          magistratStatus: magistratStatusOf(candidature.magistratStatus).label,
          modifiedOn,
          name: magistratFullName(candidature.magistrat),
          posteId,
          sgComment: candidature.sgComment?.comment ?? null,
          status: listedStatusOf(status.id).label,
          submittedAt: candidature.submittedAt,
          withdrawnOn,
        },
      ];
    });
    const publishedOn = DateOnly.fromOptionalUtcDate(appel.publishedOn);
    const heading = appelACandidaturesHeadingOf(appel.type);
    const sheetOf = (group: AppelPosteGroup, rows: readonly Row[]): Sheet =>
      Spreadsheet.sheet<Row>({
        columns: [
          { label: 'Poste', required: true, type: 'longText', valueOf: ({ poste }) => poste, width: 64 },
          {
            label: 'Identifiant',
            type: 'text',
            valueOf: ({ candidature }) => candidature.lolfiId,
            width: 14,
          },
          {
            label: 'Magistrat',
            type: 'longText',
            valueOf: ({ candidature }) => candidature.name,
            width: 40,
          },
          {
            label: 'Date de candidature',
            type: 'date',
            valueOf: ({ candidature }) => DateOnly.fromInstantInParis(candidature.submittedAt),
            width: 14,
          },
          {
            label: 'Modifiée le',
            type: 'date',
            valueOf: ({ candidature }) => candidature.modifiedOn,
            width: 14,
          },
          { label: 'Statut', type: 'text', valueOf: ({ candidature }) => candidature.status, width: 12 },
          {
            label: 'Retirée ou close le',
            type: 'date',
            valueOf: ({ candidature }) => candidature.withdrawnOn ?? candidature.closedOn,
            width: 14,
          },
          {
            label: 'Statut du magistrat',
            type: 'text',
            valueOf: ({ candidature }) => candidature.magistratStatus,
            width: 20,
          },
          {
            label: 'Commentaire du secrétariat général',
            type: 'longText',
            valueOf: ({ candidature }) => candidature.sgComment,
            width: 60,
          },
          {
            label: 'Commentaire du magistrat',
            type: 'longText',
            valueOf: ({ candidature }) => candidature.magistratComment,
            width: 60,
          },
        ],
        count: { one: 'candidature', other: 'candidatures' },
        emptyText: candidatures.length
          ? 'Aucune candidature à ces postes'
          : 'L’appel n’a reçu aucune candidature',
        name: SHEET_NAMES[group],
        rows,
        title: {
          context: publishedOn ? `${heading} publié le ${frenchDate(publishedOn)}` : heading,
          subject: 'Candidatures',
        },
      });
    const [first, ...others] = exportedCandidaturesOf(groups, candidatures).map(({ id, rows }) =>
      sheetOf(id, rows),
    );

    return this.spreadsheet.toFile({
      fileName: [
        'candidatures',
        'AAC',
        appelACandidaturesTypeInSentenceOf(appel.type),
        // the date of publication tells apart two appels of the same type; the file then ends with the date of its export
        ...(publishedOn ? ['du', publishedOn.toDate().toISOString().slice(0, 10), 'exporté le'] : []),
      ],
      // every appel targets a poste, but a general appel finds none in a copy of LOLFI without any open juridiction
      sheets: first ? [first, ...others] : [sheetOf('ALL', [])],
    });
  }
}
