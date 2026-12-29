import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { makeId } from '../../../../../utils/id';
import { assertIsDefined, isDefined } from '../../../../../utils/is-defined';
import { dateToTimeOnly } from '../../../../../utils/time-only';
import { writerOf } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { prismaGenderEnumToGenderEnum } from '../../../../shared/mappers/gender-enum.mapper';
import { prismaRoleEnumToRoleEnum } from '../../../../shared/mappers/role-enum.mapper';
import { DocNominationFileOutcomeEnum } from '../../../shared/domain/doc-nomination-file-outcome';
import { parseNamedMembres } from '../../../shared/infrastructure/named-membres';
import { ordreDuJourContentOf } from '../../../shared/infrastructure/ordre-du-jour-content';
import { ProcesVerbalMembre } from '../../domain/proces-verbal-membre';
import { ProcesVerbalMembresList } from '../../domain/proces-verbal-membre-list';
import { ProcesVerbalPresidentDeSeance } from '../../domain/proces-verbal-president-de-seance';
import { ProcesVerbalSecretaireDeSeance } from '../../domain/proces-verbal-secretaire-de-seance';
import { ProcesVerbalSessionMeeting } from '../../domain/proces-verbal-session-meeting';
import { RECORDED_PRINT, recordedPrint } from '../recorded-print';
import { RECORDED_SIGNATORIES, recordedSignatories } from '../recorded-signatories';
import { procesVerbalFileNote } from '../services/renderers/proces-verbal-note.html';
import type { ProcesVerbalRenderContext } from '../services/renderers/proces-verbal.renderer';

import { ProcesVerbalVersionFinder } from './proces-verbal-version.finder';

const SIGNATORY_ACCOUNT = {
  firstName: true,
  fonctionAuCsm: true,
  gender: true,
  id: true,
  lastName: true,
  role: true,
  titre: true,
} as const satisfies Prisma.UserSelect;

type SignatoryAccount = Prisma.UserGetPayload<{ select: typeof SIGNATORY_ACCOUNT }>;

@Injectable()
export class ProcesVerbalRenderContextFinder {
  constructor(
    private readonly db: Db,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async find(query: { procesVerbalId: string }): Promise<ProcesVerbalRenderContext> {
    const versionId = await this.procesVerbalVersionFinder.latest(query);
    const procesVerbal = await this.db.tx.procesVerbalVersion.findUnique({
      select: {
        ...RECORDED_PRINT,
        ...RECORDED_SIGNATORIES,
        conclusionHtml: true,
        conclusionOutdated: true,
        hasRenunciation: true,
        introHtml: true,
        introOutdated: true,
        justiceDepartmentContactName: true,
        membres: {
          select: {
            firstName: true,
            gender: true,
            isAbsent: true,
            lastName: true,
            membreId: true,
            sort: true,
            titre: true,
          },
        },
        nominationFiles: {
          orderBy: { number: 'asc' },
          select: {
            editor: { select: { firstName: true, id: true, lastName: true } },
            grade: true,
            htmlEdited: true,
            htmlEditedAt: true,
            htmlFromOrdreDuJour: true,
            htmlOutdated: true,
            id: true,
            membresDeportes: true,
            name: true,
            nominationFileId: true,
            note: true,
            noteEditedAt: true,
            noteEditor: { select: { firstName: true, id: true, lastName: true } },
            noteOutdatedBy: true,
            noteStatus: true,
            number: true,
            outcome: true,
            position: true,
            rapporteurs: true,
            targetedGrade: true,
            targetedPosition: true,
          },
        },
        presidentDeSeance: { select: { ...SIGNATORY_ACCOUNT, sort: true } },
        procesVerbal: {
          select: {
            ordreDuJour: {
              select: {
                formation: true,
                id: true,
                sessionId: true,
                versions: {
                  orderBy: { version: 'desc' },
                  select: {
                    _count: { select: { nominationFiles: true } },
                    date: true,
                    nominationFiles: {
                      select: {
                        editor: { select: { firstName: true, id: true, lastName: true } },
                        htmlEdited: true,
                        htmlEditedAt: true,
                        nominationFileId: true,
                      },
                      where: { htmlEdited: { not: null } },
                    },
                    status: true,
                  },
                  take: 2,
                },
              },
            },
          },
        },
        secretaireDeSeance: { select: SIGNATORY_ACCOUNT },
        sectionIntros: { select: { html: true, outcome: true } },
        sectionTitles: { select: { outcome: true, title: true } },
        sessionMeetingDate: true,
        sessionMeetingEndingTime: true,
        sessionMeetingStartingTime: true,
      } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { id: versionId },
    });

    if (!procesVerbal) throw new NotFoundException();

    const ordreDuJourFiles = await this.db.tx.ordreDuJourNominationFile.findMany({
      distinct: ['nominationFileId'],
      select: {
        nominationFileId: true,
        version: { select: { ordreDuJourId: true } },
      } satisfies Prisma.OrdreDuJourNominationFileSelect,
      where: {
        nominationFileId: { not: null },
        version: { ordreDuJour: { procesVerbalId: query.procesVerbalId } },
      },
    });
    const fileOrdresDuJour = new Map(
      ordreDuJourFiles.flatMap(({ nominationFileId, version }) =>
        nominationFileId ? [[nominationFileId, version.ordreDuJourId] as const] : [],
      ),
    );

    const { ordreDuJour } = procesVerbal.procesVerbal;
    // the procès-verbal speaks of the ordre du jour as it was validated, and of its draft only while the ordre du jour
    // has never been validated, which is the one case where nothing else exists to speak of
    const ordreDuJourContent = ordreDuJourContentOf(ordreDuJour?.versions ?? []);
    if (!ordreDuJour || !ordreDuJourContent) throw new NotFoundException();

    const ordreDuJourProposals = new Map(
      ordreDuJourContent.nominationFiles.flatMap((file) =>
        file.nominationFileId && file.htmlEdited
          ? [
              [
                file.nominationFileId,
                { at: file.htmlEditedAt, by: writerOf(file.editor), html: file.htmlEdited },
              ] as const,
            ]
          : [],
      ),
    );

    const formation = prismaFormationEnumToFormationEnum(ordreDuJour.formation);

    // a validated procès-verbal never changes: it reads as the validation recorded it
    const isValidated = procesVerbal.status === 'VALIDATED';
    // a draft, or a version whose render recorded nothing, reads today's values
    const printed = recordedPrint(procesVerbal) ?? {
      ordreDuJourDate: DateOnly.fromUtcDate(ordreDuJourContent.date),
      propositionCount: ordreDuJourContent._count.nominationFiles,
      sessionDate: (await this.sessions.internalGetSession({ sessionId: ordreDuJour.sessionId })).date,
    };
    const { presidentDeSeance, secretaireDeSeance } = isValidated
      ? recordedSignatories(procesVerbal)
      : this.currentSignatories(procesVerbal, { formation, procesVerbalId: query.procesVerbalId });

    // a draft prints its membres under their name of today, as it does its président de séance and its secrétaire de séance
    const accounts = isValidated
      ? []
      : await this.db.tx.user.findMany({
          select: { firstName: true, id: true, lastName: true } satisfies Prisma.UserSelect,
          where: { id: { in: procesVerbal.membres.map(({ membreId }) => membreId) } },
        });
    const names = new Map(accounts.map(({ id, ...name }) => [id, name]));
    const membresList = ProcesVerbalMembresList.from(
      procesVerbal.membres.map((membre) =>
        ProcesVerbalMembre.recorded({
          ...membre,
          ...names.get(membre.membreId),
          gender: prismaGenderEnumToGenderEnum(membre.gender),
        }),
      ),
    );

    const userDefinedInto = procesVerbal.introHtml?.trim()
      ? { html: procesVerbal.introHtml?.trim(), isOutdated: procesVerbal.introOutdated }
      : undefined;

    const userDefinedConclusion = procesVerbal.conclusionHtml?.trim()
      ? { html: procesVerbal.conclusionHtml?.trim(), isOutdated: procesVerbal.conclusionOutdated }
      : undefined;

    const sectionTitles = procesVerbal.sectionTitles.flatMap(({ outcome, title }) => {
      const html = title?.trim();
      if (!html) return [];

      return [{ html, outcome, type: 'title' as const }];
    });
    const sectionIntros = procesVerbal.sectionIntros.map(({ html, outcome }) => ({
      html,
      outcome,
      type: 'intro' as const,
    }));

    const userDefinedOutcomes = [...sectionTitles, ...sectionIntros].reduce(
      (outcomes, x) => ({
        ...outcomes,
        [x.outcome]: {
          ...outcomes[x.outcome],
          [x.type]: { html: x.html, isOutdated: false },
        },
      }),
      {} as {
        [K in DocNominationFileOutcomeEnum]?: {
          [KK in 'title' | 'intro']?: { html: string; isOutdated: boolean };
        };
      },
    );

    // a block the procès-verbal never rewrote still goes stale when the ordre du jour writes its own sentence,
    // so the flag travels even with no text of its own
    const userDefinedFiles = Object.fromEntries(
      procesVerbal.nominationFiles
        .filter((f) => f.nominationFileId && (f.htmlEdited?.trim() || f.htmlOutdated))
        .map(
          (f) =>
            [
              f.nominationFileId,
              {
                editedAt: f.htmlEditedAt,
                editedBy: writerOf(f.editor),
                fromOrdreDuJour: f.htmlFromOrdreDuJour,
                html: f.htmlEdited,
                isOutdated: f.htmlOutdated,
              },
            ] as const,
        ),
    );

    const sessionMeeting = ProcesVerbalSessionMeeting.from({
      date: DateOnly.fromUtcDate(procesVerbal.sessionMeetingDate),
      endTime: dateToTimeOnly(procesVerbal.sessionMeetingEndingTime),
      startTime: dateToTimeOnly(procesVerbal.sessionMeetingStartingTime),
    });

    return {
      fileOrdresDuJour,
      files: procesVerbal.nominationFiles.map((f) => ({
        currentGrade: f.grade,
        currentPosition: f.position,
        id: f.id,
        name: f.name,
        nominationFileId: isDefined(f.nominationFileId)
          ? makeId('NominationFileId', f.nominationFileId)
          : null,
        note: procesVerbalFileNote(f),
        number: f.number,
        outcome: f.outcome,
        rapporteurs: parseNamedMembres(f.rapporteurs).map(({ name }) => name),
        targetedGrade: f.targetedGrade,
        targetedPosition: f.targetedPosition ?? '',
      })),
      hasRenouncement: procesVerbal.hasRenunciation,
      justiceDepartmentContact: procesVerbal.justiceDepartmentContactName,
      membres: membresList,
      ordreDuJour: {
        date: printed.ordreDuJourDate,
        formation,
        id: ordreDuJour.id,
        propositionCount: printed.propositionCount,
      },
      ordreDuJourProposals,
      presidentDeSeance,
      secretaireDeSeance,
      session: { date: printed.sessionDate, id: ordreDuJour.sessionId },
      sessionMeeting,
      userDefinedBlocks: {
        conclusion: userDefinedConclusion,
        files: userDefinedFiles,
        intro: userDefinedInto,
        outcomes: userDefinedOutcomes,
      },
    } satisfies ProcesVerbalRenderContext;
  }

  /** a draft names its président de séance and its secrétaire de séance after their account, which must still fit the part */
  private currentSignatories(
    procesVerbal: {
      presidentDeSeance: (SignatoryAccount & { sort: number }) | null;
      secretaireDeSeance: SignatoryAccount | null;
    },
    context: { formation: FormationEnum; procesVerbalId: string },
  ): {
    presidentDeSeance: ProcesVerbalPresidentDeSeance;
    secretaireDeSeance: ProcesVerbalSecretaireDeSeance;
  } {
    const presidentDeSeance = assertIsDefined(
      procesVerbal.presidentDeSeance,
      `unknown presidentDeSeance for procès-verbal "${context.procesVerbalId}"`,
    );
    const secretaireDeSeance = assertIsDefined(
      procesVerbal.secretaireDeSeance,
      `unknown secretaireDeSeance for procès-verbal "${context.procesVerbalId}"`,
    );

    return {
      presidentDeSeance: ProcesVerbalPresidentDeSeance.from({
        ...presidentDeSeance,
        expectedFormation: context.formation,
        gender: prismaGenderEnumToGenderEnum(presidentDeSeance.gender),
        role: prismaRoleEnumToRoleEnum(presidentDeSeance.role),
      }),
      secretaireDeSeance: ProcesVerbalSecretaireDeSeance.from({
        ...secretaireDeSeance,
        gender: prismaGenderEnumToGenderEnum(secretaireDeSeance.gender),
        role: prismaRoleEnumToRoleEnum(secretaireDeSeance.role),
      }),
    };
  }
}
