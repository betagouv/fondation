import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { lockOrdresDuJourRawQuery, lockProcesVerbauxRawQuery } from '../../../generated/prisma/sql';
import { DateOnly, DateOnlyJson } from '../../../utils/date-only';
import { isDefined } from '../../../utils/is-defined';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { MembresService } from '../../membres';
import { TransparenceService } from '../../session/transparence/infrastructure/transparence.service';
import { SimpleAuthService } from '../../simple-auth';
import { DocPropositionOutcomeEnum } from '../shared/domain/doc-proposition-outcome';
import { DocsPropositionsFinder } from '../shared/infrastructure/finders/docs-propositions.finder';
import {
  OrdreDuJourFinder,
  FoundOrdresDuJourDto,
} from '../shared/infrastructure/finders/ordre-du-jour.finder';
import { namedMembresOf } from '../shared/infrastructure/named-membres';

import { ProcesVerbal } from './domain/proces-verbal';
import { ProcesVerbalMembre } from './domain/proces-verbal-membre';
import { ProcesVerbalMembresList } from './domain/proces-verbal-membre-list';
import { ProcesVerbalPresidentDeSeance } from './domain/proces-verbal-president-de-seance';
import { ProcesVerbalSecretaireDeSeance } from './domain/proces-verbal-secretaire-de-seance';
import { ProcesVerbalSessionMeeting } from './domain/proces-verbal-session-meeting';
import { ProcesVerbalVersionFinder } from './infrastructure/finders/proces-verbal-version.finder';
import {
  CreatedProcesVerbalDto,
  DetailedProcesVerbalDocumentDto,
  EditedProcesVerbalPropositionNoteDto,
} from './infrastructure/proces-verbaux.dto';
import { DetailsProcesVerbalDocumentQuery } from './infrastructure/queries/details-proces-verbal-document.query';
import { DetailsProcesVerbalPropositionNoteQuery } from './infrastructure/queries/details-proces-verbal-proposition-note.query';
import {
  DetailedProcesVerbalMetadataDto,
  DetailsProcesVerbalQuery,
} from './infrastructure/queries/details-proces-verbal.query';
import {
  DetailedSessionProcesVerbalDto,
  DetailsSessionProcesVerbalQuery,
} from './infrastructure/queries/details-session-proces-verbal.query';
import { FindProcesVerbalDocumentPdfQuery } from './infrastructure/queries/find-proces-verbal-document-pdf.query';
import { FindProcesVerbalDocumentQuery } from './infrastructure/queries/find-proces-verbal-document.query';
import { ProcesVerbalRepository } from './infrastructure/repositories/proces-verbal.repository';

@Injectable()
export class ProcesVerbauxService {
  constructor(
    private readonly procesVerbalRepository: ProcesVerbalRepository,

    private readonly ordreDuJourFinder: OrdreDuJourFinder,
    private readonly docsPropositionsFinder: DocsPropositionsFinder,

    private readonly detailsProcesVerbalDocumentQuery: DetailsProcesVerbalDocumentQuery,
    private readonly detailsProcesVerbalPropositionNoteQuery: DetailsProcesVerbalPropositionNoteQuery,
    private readonly detailsProcesVerbalMetadataQuery: DetailsProcesVerbalQuery,
    private readonly detailsSessionProcesVerbalQuery: DetailsSessionProcesVerbalQuery,
    private readonly findProcesVerbalDocumentPdfQuery: FindProcesVerbalDocumentPdfQuery,
    private readonly findProcesVerbalDocumentQuery: FindProcesVerbalDocumentQuery,

    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,

    private readonly clock: Clock,
    private readonly db: Db,
    private readonly auth: SimpleAuthService,
    private readonly membres: MembresService,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  detailsSessionProcesVerbal(query: {
    procesVerbalId: string;
    sessionId: string;
  }): Promise<DetailedSessionProcesVerbalDto> {
    return this.detailsSessionProcesVerbalQuery.handle(query);
  }

  listOrdresDuJourForNewProcesVerbal(query: {
    sessionId: string;
    ignoreProcesVerbalId?: string;
  }): Promise<FoundOrdresDuJourDto> {
    return this.ordreDuJourFinder.findReadyForProcesVerbal(query);
  }

  @Transactional()
  async createProcesVerbal(command: {
    absentMembreIds: readonly string[];
    authorId: string;
    hasRenunciation: boolean;
    ordreDuJourId: string;
    presidentDeSeanceId: string;
    representantDsjId: string;
    secretaireDeSeanceId: string;
    sessionId: string;
    sessionMeetingDate: DateOnlyJson;
    sessionMeetingEndingTime: { hours: number; minutes: number; seconds: number };
    sessionMeetingTime: { hours: number; minutes: number; seconds: number };
  }): Promise<CreatedProcesVerbalDto> {
    const session = await this.sessions.internalGetSession({ sessionId: command.sessionId });

    const secretaireDeSeance = await this.auth.detailsUser({
      impersonationId: undefined,
      userId: command.secretaireDeSeanceId,
    });

    const {
      items: [ordreDuJour],
    } = await this.ordreDuJourFinder.findReadyForProcesVerbal({
      ids: new Set([command.ordreDuJourId]),
      sessionId: command.sessionId,
    });
    if (!ordreDuJour) throw new NotFoundException();

    const presidentDeSeance = await this.membres.internalGetMembre({ id: command.presidentDeSeanceId });
    const membres = await this.membres.internalFindMembresByFormation({ formation: session.formation });

    const procesVerbal = ProcesVerbal.create({
      authorId: command.authorId,
      snapshot: {
        hasRenunciation: command.hasRenunciation,
        membres: ProcesVerbalMembresList.from(
          membres.map((membre) =>
            ProcesVerbalMembre.from({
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

        presidentDeSeance: ProcesVerbalPresidentDeSeance.from({
          ...presidentDeSeance, // oxlint-disable-line typescript/no-misused-spread
          expectedFormation: ordreDuJour.formation,
        }),
        representantDsjId: BigInt(command.representantDsjId),
        secretaireDeSeance: ProcesVerbalSecretaireDeSeance.from({
          ...secretaireDeSeance, // oxlint-disable-line typescript/no-misused-spread
          id: secretaireDeSeance.userId,
        }),
        sessionMeeting: ProcesVerbalSessionMeeting.from({
          date: DateOnly.fromJson(command.sessionMeetingDate),
          endTime: command.sessionMeetingEndingTime,
          startTime: command.sessionMeetingTime,
        }),
      },
    });

    await this.procesVerbalRepository.persist(procesVerbal);
    return { id: procesVerbal.id };
  }

  // TODO: refactor
  @Transactional()
  async updateProcesVerbal(command: {
    absentMembreIds: readonly string[];
    authorId: string;
    hasRenunciation: boolean;
    id: string;
    presidentDeSeanceId: string;
    representantDsjId: string;
    secretaireDeSeanceId: string;
    sessionMeetingDate: DateOnlyJson;
    sessionMeetingEndingTime: { hours: number; minutes: number; seconds: number };
    sessionMeetingTime: { hours: number; minutes: number; seconds: number };
  }): Promise<void> {
    await this.lockProcesVerbal(command.id);

    const procesVerbal = await this.procesVerbalRepository.find({
      actorId: command.authorId,
      id: command.id,
    });

    const secretaireDeSeance = await this.auth.detailsUser({
      impersonationId: undefined,
      userId: command.secretaireDeSeanceId,
    });
    const presidentDeSeance = await this.membres.internalGetMembre({ id: command.presidentDeSeanceId });
    const membres = await this.membres.internalFindMembresByFormation({
      formation: procesVerbal.formation,
      includeIds: procesVerbal.recordedMembreIds,
    });

    const {
      items: [ordreDuJour],
    } = await this.ordreDuJourFinder.findReadyForProcesVerbal({
      ids: new Set([procesVerbal.snapshot.meta.ordreDuJour.id]),
      ignoreProcesVerbalId: command.id,
      sessionId: procesVerbal.snapshot.meta.ordreDuJour.session.id,
    });
    if (!ordreDuJour) throw new NotFoundException();

    const { items: ordreDuJourPropositions } = await this.docsPropositionsFinder.findByOrdreDuJourIds({
      ignoreProcesVerbalId: procesVerbal.id,
      ordreDuJourIds: new Set([ordreDuJour.id]),
    });

    procesVerbal.update({
      authorId: command.authorId,
      procesVerbal: {
        hasRenunciation: command.hasRenunciation,
        membres: ProcesVerbalMembresList.from(
          membres.map((membre) =>
            ProcesVerbalMembre.from({
              ...membre, // oxlint-disable-line typescript/no-misused-spread
              expectedFormation: procesVerbal.formation,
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
        presidentDeSeance: ProcesVerbalPresidentDeSeance.from({
          ...presidentDeSeance, // oxlint-disable-line typescript/no-misused-spread
          expectedFormation: procesVerbal.formation,
        }),
        propositions: ordreDuJourPropositions.flatMap((proposition) =>
          proposition.outcome !== null
            ? [
                {
                  membresDeportes: namedMembresOf(proposition.membresDeportes),
                  outcome: proposition.outcome,
                  propositionId: proposition.id,
                  rapporteurs: namedMembresOf(proposition.rapporteurs),
                },
              ]
            : [],
        ),
        representantDsjId: BigInt(command.representantDsjId),
        secretaireDeSeance: ProcesVerbalSecretaireDeSeance.from({
          ...secretaireDeSeance, // oxlint-disable-line typescript/no-misused-spread
          id: secretaireDeSeance.userId,
        }),
        sessionMeeting: ProcesVerbalSessionMeeting.from({
          date: DateOnly.fromJson(command.sessionMeetingDate),
          endTime: command.sessionMeetingEndingTime,
          startTime: command.sessionMeetingTime,
        }),
      },
    });

    await this.procesVerbalRepository.persist(procesVerbal);
  }

  getOrCreateProcesVerbalDocument(query: { id: string }): Promise<string> {
    return this.findProcesVerbalDocumentQuery.handle(query);
  }

  getOrCreateProcesVerbalDocumentPdf(query: { id: string }): Promise<StreamableFile> {
    return this.findProcesVerbalDocumentPdfQuery.handle(query);
  }

  detailsProcesVerbalMetadata(query: { procesVerbalId: string }): Promise<DetailedProcesVerbalMetadataDto> {
    return this.detailsProcesVerbalMetadataQuery.handle(query);
  }

  detailsProcesVerbalDocument(query: { id: string }): Promise<DetailedProcesVerbalDocumentDto> {
    return this.detailsProcesVerbalDocumentQuery.handle(query);
  }

  @Transactional()
  async deleteProcesVerbal(command: { id: string }): Promise<void> {
    // the deletion unlinks the ordre du jour before the procès-verbal goes: the ordre du jour is locked first, as everywhere else
    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      where: { procesVerbalId: command.id },
      select: { id: true } satisfies Prisma.OrdreDuJourSelect,
    });
    await this.db.tx.$queryRawTyped(lockOrdresDuJourRawQuery(ordresDuJour.map(({ id }) => id)));

    await this.withProcesVerbal({ actorId: null, id: command.id }, (procesVerbal) => procesVerbal.delete());
  }

  async validateProcesVerbal(command: { id: string; authorId: string }): Promise<void> {
    // rendering and uploading the PDF stay out of the transaction: they would hold a connection for seconds
    await this.findProcesVerbalDocumentPdfQuery.ensure({ id: command.id });

    await this.db.withTransaction(async () => {
      // withProcesVerbal locks the procès-verbal: a validation sent twice waits for the first one, then finds it validated
      await this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
        procesVerbal.validate({ at: this.clock.now(), authorId: command.authorId }),
      );
    });
  }

  @Transactional()
  async discardProcesVerbalDraft(command: { id: string }): Promise<void> {
    // an update the application makes to the draft lands either before, and the draft changes show it, or after
    await this.lockProcesVerbal(command.id);

    const publishedId = await this.procesVerbalVersionFinder.published({ procesVerbalId: command.id });
    const changes = await this.procesVerbalVersionFinder.draftChanges({ procesVerbalId: command.id });

    await this.withProcesVerbal({ actorId: null, id: command.id }, (procesVerbal) =>
      procesVerbal.discardDraft({ ...changes, hasValidatedVersion: isDefined(publishedId) }),
    );
  }

  editProcesVerbalIntro(command: {
    authorId: string;
    id: string;
    html: string;
    outdated: boolean;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.editIntro({ html: command.html, outdated: command.outdated }),
    );
  }

  resetProcesVerbalIntro(command: { authorId: string; id: string }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.resetIntro(),
    );
  }

  editProcesVerbalConclusion(command: {
    authorId: string;
    id: string;
    html: string;
    outdated: boolean;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.editConclusion({ html: command.html, outdated: command.outdated }),
    );
  }

  resetProcesVerbalConclusion(command: { authorId: string; id: string }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.resetConclusion(),
    );
  }

  resetProcesVerbalProposition(command: {
    authorId: string;
    id: string;
    propositionId: string;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.resetProposition({ propositionId: command.propositionId }),
    );
  }

  @Transactional()
  async editProcesVerbalPropositionNote(command: {
    authorId: string;
    html: string;
    id: string;
    propositionId: string;
  }): Promise<EditedProcesVerbalPropositionNoteDto> {
    await this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.editPropositionNote(command),
    );

    return this.detailsProcesVerbalPropositionNoteQuery.handle({
      procesVerbalId: command.id,
      propositionId: command.propositionId,
    });
  }

  deleteProcesVerbalPropositionNote(command: {
    authorId: string;
    id: string;
    propositionId: string;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.deletePropositionNote({ propositionId: command.propositionId }),
    );
  }

  resetProcesVerbalPropositionNote(command: {
    authorId: string;
    id: string;
    propositionId: string;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.resetPropositionNote({ propositionId: command.propositionId }),
    );
  }

  editProcesVerbalSectionTitle(command: {
    authorId: string;
    id: string;
    outcome: DocPropositionOutcomeEnum;
    text: string;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.editSectionTitle({ outcome: command.outcome, text: command.text }),
    );
  }

  resetProcesVerbalSectionTitle(command: {
    authorId: string;
    id: string;
    outcome: DocPropositionOutcomeEnum;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.resetSectionTitle({ outcome: command.outcome }),
    );
  }

  editProcesVerbalSectionIntro(command: {
    authorId: string;
    id: string;
    outcome: DocPropositionOutcomeEnum;
    html: string;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.editSectionIntro({ html: command.html, outcome: command.outcome }),
    );
  }

  resetProcesVerbalSectionIntro(command: {
    authorId: string;
    id: string;
    outcome: DocPropositionOutcomeEnum;
  }): Promise<void> {
    return this.withProcesVerbal({ actorId: command.authorId, id: command.id }, (procesVerbal) =>
      procesVerbal.resetSectionIntro({ outcome: command.outcome }),
    );
  }

  @Transactional()
  private async withProcesVerbal(
    query: { actorId: string | null; id: string },
    mutation: (procesVerbal: ProcesVerbal) => void,
  ): Promise<void> {
    await this.lockProcesVerbal(query.id);

    const procesVerbal = await this.procesVerbalRepository.find(query);

    mutation(procesVerbal);

    await this.procesVerbalRepository.persist(procesVerbal);
  }

  /** a validation or a discard of the draft lands before a change, which then opens a new draft, or after it */
  private async lockProcesVerbal(id: string): Promise<void> {
    await this.db.tx.$queryRawTyped(lockProcesVerbauxRawQuery([id]));
  }
}
