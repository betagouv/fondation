import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { lockOrdresDuJourRawQuery, lockOfficialReportsRawQuery } from '../../../generated/prisma/sql';
import { DateOnly, DateOnlyJson } from '../../../utils/date-only';
import { isDefined } from '../../../utils/is-defined';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { MembresService } from '../../membres';
import { TransparenceService } from '../../session/transparence/infrastructure/transparence.service';
import { SimpleAuthService } from '../../simple-auth';
import { DocNominationFileOutcomeEnum } from '../shared/domain/doc-nomination-file-outcome';
import { DocsNominationFilesFinder } from '../shared/infrastructure/finders/docs-nomination-files.finder';
import {
  OrdreDuJourFinder,
  FoundOrdresDuJourDto,
} from '../shared/infrastructure/finders/ordre-du-jour.finder';
import { namedMembresOf } from '../shared/infrastructure/named-membres';

import { OfficialReport } from './domain/official-report';
import { OfficialReportMembre } from './domain/official-report-membre';
import { OfficialReportMembresList } from './domain/official-report-membre-list';
import { OfficialReportPresidentDeSeance } from './domain/official-report-president-de-seance';
import { OfficialReportSecretaireDeSeance } from './domain/official-report-secretaire-de-seance';
import { OfficialReportSessionMeeting } from './domain/official-report-session-meeting';
import { OfficialReportVersionFinder } from './infrastructure/finders/official-report-version.finder';
import {
  CreatedOfficialReportDto,
  DetailedOfficialReportDocumentDto,
  EditedOfficialReportFileNoteDto,
} from './infrastructure/official-reports.dto';
import { DetailsOfficialReportDocumentQuery } from './infrastructure/queries/details-official-report-document.query';
import { DetailsOfficialReportFileNoteQuery } from './infrastructure/queries/details-official-report-file-note.query';
import {
  DetailedOfficialReportMetadataDto,
  DetailsOfficialReportQuery,
} from './infrastructure/queries/details-official-report.query';
import {
  DetailedSessionOfficialReportDto,
  DetailsSessionOfficialReportQuery,
} from './infrastructure/queries/details-session-official-report.query';
import { FindOfficialReportDocumentPdfQuery } from './infrastructure/queries/find-official-report-document-pdf.query';
import { FindOfficialReportDocumentQuery } from './infrastructure/queries/find-official-report-document.query';
import { OfficialReportRepository } from './infrastructure/repositories/official-report.repository';

@Injectable()
export class OfficialReportsService {
  constructor(
    private readonly officialReportRepository: OfficialReportRepository,

    private readonly ordreDuJourFinder: OrdreDuJourFinder,
    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,

    private readonly detailsOfficialReportDocumentQuery: DetailsOfficialReportDocumentQuery,
    private readonly detailsOfficialReportFileNoteQuery: DetailsOfficialReportFileNoteQuery,
    private readonly detailsOfficialReportMetadataQuery: DetailsOfficialReportQuery,
    private readonly detailsSessionOfficialReportQuery: DetailsSessionOfficialReportQuery,
    private readonly findOfficialReportDocumentPdfQuery: FindOfficialReportDocumentPdfQuery,
    private readonly findOfficialReportDocumentQuery: FindOfficialReportDocumentQuery,

    private readonly officialReportVersionFinder: OfficialReportVersionFinder,

    private readonly clock: Clock,
    private readonly db: Db,
    private readonly auth: SimpleAuthService,
    private readonly membres: MembresService,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  detailsSessionOfficialReport(query: {
    officialReportId: string;
    sessionId: string;
  }): Promise<DetailedSessionOfficialReportDto> {
    return this.detailsSessionOfficialReportQuery.handle(query);
  }

  listOrdresDuJourForNewOfficialReport(query: {
    sessionId: string;
    ignoreOfficialReportId?: string;
  }): Promise<FoundOrdresDuJourDto> {
    return this.ordreDuJourFinder.findReportableInOfficialReport(query);
  }

  @Transactional()
  async createOfficialReport(command: {
    absentMembreIds: readonly string[];
    authorId: string;
    hasRenunciation: boolean;
    justiceDepartmentContactId: string;
    ordreDuJourId: string;
    presidentDeSeanceId: string;
    secretaireDeSeanceId: string;
    sessionId: string;
    sessionMeetingDate: DateOnlyJson;
    sessionMeetingEndingTime: { hours: number; minutes: number; seconds: number };
    sessionMeetingTime: { hours: number; minutes: number; seconds: number };
  }): Promise<CreatedOfficialReportDto> {
    const session = await this.sessions.internalGetSession({ sessionId: command.sessionId });

    const secretaireDeSeance = await this.auth.detailsUser({
      impersonationId: undefined,
      userId: command.secretaireDeSeanceId,
    });

    const {
      items: [ordreDuJour],
    } = await this.ordreDuJourFinder.findReportableInOfficialReport({
      ids: new Set([command.ordreDuJourId]),
      sessionId: command.sessionId,
    });
    if (!ordreDuJour) throw new NotFoundException();

    const presidentDeSeance = await this.membres.internalGetMembre({ id: command.presidentDeSeanceId });
    const membres = await this.membres.internalFindMembresByFormation({ formation: session.formation });

    const report = OfficialReport.create({
      authorId: command.authorId,
      snapshot: {
        hasRenunciation: command.hasRenunciation,
        justiceDepartmentContactId: BigInt(command.justiceDepartmentContactId),

        membres: OfficialReportMembresList.from(
          membres.map((membre) =>
            OfficialReportMembre.from({
              ...membre, // oxlint-disable-line typescript/no-misused-spread
              expectedFormation: ordreDuJour.formation,
              isAbsent: command.absentMembreIds.includes(membre.id),
            }),
          ),
        ),

        ordreDuJour: {
          date: DateOnly.fromJson(ordreDuJour.date),
          formation: ordreDuJour.formation,
          id: ordreDuJour.id,
          session: { date: DateOnly.fromJson(ordreDuJour.session.date), id: ordreDuJour.session.id },
        },
        presidentDeSeance: OfficialReportPresidentDeSeance.from({
          ...presidentDeSeance, // oxlint-disable-line typescript/no-misused-spread
          expectedFormation: ordreDuJour.formation,
        }),
        secretaireDeSeance: OfficialReportSecretaireDeSeance.from({
          ...secretaireDeSeance, // oxlint-disable-line typescript/no-misused-spread
          id: secretaireDeSeance.userId,
        }),
        sessionMeeting: OfficialReportSessionMeeting.from({
          date: DateOnly.fromJson(command.sessionMeetingDate),
          endTime: command.sessionMeetingEndingTime,
          startTime: command.sessionMeetingTime,
        }),
      },
    });

    await this.officialReportRepository.persist(report);
    return { id: report.id };
  }

  // TODO: refactor
  @Transactional()
  async updateOfficialReport(command: {
    absentMembreIds: readonly string[];
    authorId: string;
    hasRenunciation: boolean;
    id: string;
    justiceDepartmentContactId: string;
    presidentDeSeanceId: string;
    secretaireDeSeanceId: string;
    sessionMeetingDate: DateOnlyJson;
    sessionMeetingEndingTime: { hours: number; minutes: number; seconds: number };
    sessionMeetingTime: { hours: number; minutes: number; seconds: number };
  }): Promise<void> {
    await this.lockOfficialReport(command.id);

    const report = await this.officialReportRepository.find({ actorId: command.authorId, id: command.id });

    const secretaireDeSeance = await this.auth.detailsUser({
      impersonationId: undefined,
      userId: command.secretaireDeSeanceId,
    });
    const presidentDeSeance = await this.membres.internalGetMembre({ id: command.presidentDeSeanceId });
    const membres = await this.membres.internalFindMembresByFormation({
      formation: report.formation,
      includeIds: report.recordedMembreIds,
    });

    const {
      items: [ordreDuJour],
    } = await this.ordreDuJourFinder.findReportableInOfficialReport({
      ids: new Set([report.snapshot.meta.ordreDuJour.id]),
      ignoreOfficialReportId: command.id,
      sessionId: report.snapshot.meta.ordreDuJour.session.id,
    });
    if (!ordreDuJour) throw new NotFoundException();

    const { items: ordreDuJourFiles } = await this.docsNominationFilesFinder.findByOrdreDuJourIds({
      ignoreOfficialReportId: report.id,
      ordreDuJourIds: new Set([ordreDuJour.id]),
    });

    report.update({
      authorId: command.authorId,
      officialReport: {
        files: ordreDuJourFiles.flatMap((file) =>
          file.outcome !== null
            ? [
                {
                  membresDeportes: namedMembresOf(file.membresDeportes),
                  nominationFileId: file.id,
                  outcome: file.outcome,
                  rapporteurs: namedMembresOf(file.rapporteurs),
                },
              ]
            : [],
        ),
        hasRenunciation: command.hasRenunciation,
        justiceDepartmentContactId: BigInt(command.justiceDepartmentContactId),
        membres: OfficialReportMembresList.from(
          membres.map((membre) =>
            OfficialReportMembre.from({
              ...membre, // oxlint-disable-line typescript/no-misused-spread
              expectedFormation: report.formation,
              isAbsent: command.absentMembreIds.includes(membre.id),
            }),
          ),
        ),
        ordreDuJour: {
          date: DateOnly.fromJson(ordreDuJour.date),
          formation: ordreDuJour.formation,
          id: ordreDuJour.id,
          session: { date: DateOnly.fromJson(ordreDuJour.session.date), id: ordreDuJour.session.id },
        },
        presidentDeSeance: OfficialReportPresidentDeSeance.from({
          ...presidentDeSeance, // oxlint-disable-line typescript/no-misused-spread
          expectedFormation: report.formation,
        }),
        secretaireDeSeance: OfficialReportSecretaireDeSeance.from({
          ...secretaireDeSeance, // oxlint-disable-line typescript/no-misused-spread
          id: secretaireDeSeance.userId,
        }),
        sessionMeeting: OfficialReportSessionMeeting.from({
          date: DateOnly.fromJson(command.sessionMeetingDate),
          endTime: command.sessionMeetingEndingTime,
          startTime: command.sessionMeetingTime,
        }),
      },
    });

    await this.officialReportRepository.persist(report);
  }

  getOrCreateOfficialReportDocument(query: { id: string }): Promise<string> {
    return this.findOfficialReportDocumentQuery.handle(query);
  }

  getOrCreateOfficialReportDocumentPdf(query: { id: string }): Promise<StreamableFile> {
    return this.findOfficialReportDocumentPdfQuery.handle(query);
  }

  detailsOfficialReportMetadata(query: {
    officialReportId: string;
  }): Promise<DetailedOfficialReportMetadataDto> {
    return this.detailsOfficialReportMetadataQuery.handle(query);
  }

  detailsOfficialReportDocument(query: { id: string }): Promise<DetailedOfficialReportDocumentDto> {
    return this.detailsOfficialReportDocumentQuery.handle(query);
  }

  @Transactional()
  async deleteOfficialReport(command: { id: string }): Promise<void> {
    // the deletion unlinks the ordre du jour before the report goes: the ordre du jour is locked first, as everywhere else
    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      where: { officialReportId: command.id },
      select: { id: true } satisfies Prisma.OrdreDuJourSelect,
    });
    await this.db.tx.$queryRawTyped(lockOrdresDuJourRawQuery(ordresDuJour.map(({ id }) => id)));

    await this.withOfficialReport({ actorId: null, id: command.id }, (report) => report.delete());
  }

  async validateOfficialReport(command: { id: string; authorId: string }): Promise<void> {
    // rendering and uploading the PDF stay out of the transaction: they would hold a connection for seconds
    await this.findOfficialReportDocumentPdfQuery.ensure({ id: command.id });

    await this.db.withTransaction(async () => {
      // withOfficialReport locks the report: a validation sent twice waits for the first one, then finds it validated
      await this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
        report.validate({ at: this.clock.now(), authorId: command.authorId }),
      );
    });
  }

  @Transactional()
  async discardOfficialReportDraft(command: { id: string }): Promise<void> {
    // an update the application makes to the draft lands either before, and the draft changes show it, or after
    await this.lockOfficialReport(command.id);

    const publishedId = await this.officialReportVersionFinder.published({ officialReportId: command.id });
    const changes = await this.officialReportVersionFinder.draftChanges({ officialReportId: command.id });

    await this.withOfficialReport({ actorId: null, id: command.id }, (report) =>
      report.discardDraft({ ...changes, hasValidatedVersion: isDefined(publishedId) }),
    );
  }

  editOfficialReportIntro(command: {
    authorId: string;
    id: string;
    html: string;
    outdated: boolean;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.editIntro({ html: command.html, outdated: command.outdated }),
    );
  }

  resetOfficialReportIntro(command: { authorId: string; id: string }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.resetIntro(),
    );
  }

  editOfficialReportConclusion(command: {
    authorId: string;
    id: string;
    html: string;
    outdated: boolean;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.editConclusion({ html: command.html, outdated: command.outdated }),
    );
  }

  resetOfficialReportConclusion(command: { authorId: string; id: string }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.resetConclusion(),
    );
  }

  resetOfficialReportFile(command: {
    authorId: string;
    id: string;
    nominationFileId: string;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.resetFile({ nominationFileId: command.nominationFileId }),
    );
  }

  @Transactional()
  async editOfficialReportFileNote(command: {
    authorId: string;
    html: string;
    id: string;
    nominationFileId: string;
  }): Promise<EditedOfficialReportFileNoteDto> {
    await this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.editFileNote(command),
    );

    return this.detailsOfficialReportFileNoteQuery.handle({
      nominationFileId: command.nominationFileId,
      officialReportId: command.id,
    });
  }

  deleteOfficialReportFileNote(command: {
    authorId: string;
    id: string;
    nominationFileId: string;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.deleteFileNote({ nominationFileId: command.nominationFileId }),
    );
  }

  resetOfficialReportFileNote(command: {
    authorId: string;
    id: string;
    nominationFileId: string;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.resetFileNote({ nominationFileId: command.nominationFileId }),
    );
  }

  editOfficialReportSectionTitle(command: {
    authorId: string;
    id: string;
    outcome: DocNominationFileOutcomeEnum;
    text: string;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.editSectionTitle({ outcome: command.outcome, text: command.text }),
    );
  }

  resetOfficialReportSectionTitle(command: {
    authorId: string;
    id: string;
    outcome: DocNominationFileOutcomeEnum;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.resetSectionTitle({ outcome: command.outcome }),
    );
  }

  editOfficialReportSectionIntro(command: {
    authorId: string;
    id: string;
    outcome: DocNominationFileOutcomeEnum;
    html: string;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.editSectionIntro({ html: command.html, outcome: command.outcome }),
    );
  }

  resetOfficialReportSectionIntro(command: {
    authorId: string;
    id: string;
    outcome: DocNominationFileOutcomeEnum;
  }): Promise<void> {
    return this.withOfficialReport({ actorId: command.authorId, id: command.id }, (report) =>
      report.resetSectionIntro({ outcome: command.outcome }),
    );
  }

  @Transactional()
  private async withOfficialReport(
    query: { actorId: string | null; id: string },
    mutation: (report: OfficialReport) => void,
  ): Promise<void> {
    await this.lockOfficialReport(query.id);

    const report = await this.officialReportRepository.find(query);

    mutation(report);

    await this.officialReportRepository.persist(report);
  }

  /** a validation or a discard of the draft lands before a change, which then opens a new draft, or after it */
  private async lockOfficialReport(id: string): Promise<void> {
    await this.db.tx.$queryRawTyped(lockOfficialReportsRawQuery([id]));
  }
}
