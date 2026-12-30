import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { lockOrdresDuJourRawQuery } from '../../../generated/prisma/sql';
import { DateOnly, DateOnlyJson } from '../../../utils/date-only';
import { isDefined } from '../../../utils/is-defined';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { MembresService } from '../../membres';
import { TransparenceService } from '../../session/transparence/infrastructure/transparence.service';
import { ActedPropositionsFinder } from '../shared/infrastructure/finders/acted-propositions.finder';
import { DocsPropositionsFinder } from '../shared/infrastructure/finders/docs-propositions.finder';
import { namedMembresOf } from '../shared/infrastructure/named-membres';
import {
  ORDRE_DU_JOUR_CONTENT_VERSIONS,
  ordreDuJourContentOf,
} from '../shared/infrastructure/ordre-du-jour-content';
import { InvalidateDocsUseCase } from '../shared/infrastructure/use-cases/invalidate-docs.use-case';

import { OrdreDuJour } from './domain/ordre-du-jour';
import { OrdreDuJourVersionFinder } from './infrastructure/finders/ordre-du-jour-version.finder';
import { CreatedOrdreDuJourDto } from './infrastructure/ordres-du-jour.dto';
import {
  DetailedOrdreDuJourDocumentBlocksDto,
  DetailsOrdreDuJourDocumentBlocksQuery,
} from './infrastructure/queries/details-ordre-du-jour-document-blocks.query';
import {
  DetailedOrdreDuJourMetadata,
  DetailsOrdreDuJourMetadataQuery,
} from './infrastructure/queries/details-ordre-du-jour-metadata.query';
import {
  DetailedOrdreDuJourPropositionsDto,
  DetailsOrdreDuJourPropositionsQuery,
} from './infrastructure/queries/details-ordre-du-jour-propositions.query';
import {
  DetailedSessionOrdreDuJour,
  DetailsSessionOrdreDuJourQuery,
} from './infrastructure/queries/details-session-ordre-du-jour.query';
import { FindOrdreDuJourDocumentPdfQuery } from './infrastructure/queries/find-ordre-du-jour-document-pdf.query';
import { FindOrdreDuJourDocumentQuery } from './infrastructure/queries/find-ordre-du-jour-document.query';
import { OrdreDuJourRepository } from './infrastructure/repositories/ordre-du-jour.repository';

@Injectable()
export class OrdresDuJourService {
  constructor(
    private readonly ordreDuJourRepository: OrdreDuJourRepository,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,
    private readonly docsPropositionsFinder: DocsPropositionsFinder,
    private readonly actedPropositionsFinder: ActedPropositionsFinder,
    private readonly detailsOrdreDuJourMetadataQuery: DetailsOrdreDuJourMetadataQuery,
    private readonly detailsOrdreDuJourPropositionsQuery: DetailsOrdreDuJourPropositionsQuery,
    private readonly detailsOrdreDuJourDocumentBlocksQuery: DetailsOrdreDuJourDocumentBlocksQuery,
    private readonly detailsSessionOrdreDuJourQuery: DetailsSessionOrdreDuJourQuery,
    private readonly findOrdreDuJourDocumentPdfQuery: FindOrdreDuJourDocumentPdfQuery,
    private readonly findOrdreDuJourDocumentQuery: FindOrdreDuJourDocumentQuery,
    private readonly invalidateDocsUseCase: InvalidateDocsUseCase,
    private readonly clock: Clock,
    private readonly db: Db,

    private readonly membres: MembresService,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async createOrdreDuJour(command: {
    authorId: string;
    date: DateOnlyJson;
    presidentDeSeanceId: string;
    propositionIds: readonly string[];
    sessionId: string;
    sessionMeetingDate: DateOnlyJson;
  }): Promise<CreatedOrdreDuJourDto> {
    const presidentDeSeance = await this.membres.internalGetMembre({
      id: command.presidentDeSeanceId,
    });

    const sessionPropositionIds = await this.sessions.internalFindSessionNominationFileIds({
      ids: command.propositionIds,
      sessionId: command.sessionId,
    });
    const { items: propositions } = await this.docsPropositionsFinder.find({
      ids: command.propositionIds,
      sessionId: command.sessionId,
    });

    const actedPropositionIds = await this.actedPropositionsFinder.find({
      propositionIds: new Set(propositions.map(({ id }) => id)),
    });

    const ordreDuJour = OrdreDuJour.create({
      actedPropositionIds,
      authorId: command.authorId,
      date: DateOnly.fromJson(command.date),
      presidentDeSeance,
      propositionIds: new Set(command.propositionIds),
      propositions: propositions.map((f) => ({
        currentPoste: f.magistrat.poste.label,
        grade: f.magistrat.poste.grade,
        id: f.id,
        name: f.magistrat.name,
        number: f.number,
        outcome: f.outcome,
        rapporteurs: namedMembresOf(f.rapporteurs),
        targetedGrade: f.targetPoste.grade,
        targetedPoste: f.targetPoste.label,
      })),
      sessionId: command.sessionId,
      sessionMeetingDate: DateOnly.fromJson(command.sessionMeetingDate),
      sessionPropositionIds,
    });

    await this.ordreDuJourRepository.persist(ordreDuJour);

    return { id: ordreDuJour.id };
  }

  @Transactional()
  async updateOrdreDuJourMetadata(command: {
    authorId: string;
    date: DateOnlyJson;
    ordreDuJourId: string;
    presidentDeSeanceId: string;
    sessionMeetingDate: DateOnlyJson;
  }): Promise<void> {
    await this.lockOrdreDuJour(command.ordreDuJourId);

    const ordreDuJour = await this.ordreDuJourRepository.find({
      actorId: command.authorId,
      ordreDuJourId: command.ordreDuJourId,
    });
    const diff = ordreDuJour.updateMetadata({
      authorId: command.authorId,
      date: DateOnly.fromJson(command.date),
      presidentDeSeanceId: command.presidentDeSeanceId,
      sessionMeetingDate: DateOnly.fromJson(command.sessionMeetingDate),
    });

    await this.ordreDuJourRepository.persist(ordreDuJour);

    if (diff.hasAny) await this.invalidateDocsUseCase.handle(diff.procesVerbalInvalidations);
  }

  @Transactional()
  async updateOrdreDuJourPropositions(command: {
    authorId: string;
    ordreDuJourId: string;
    propositionIds: readonly string[];
  }): Promise<void> {
    await this.lockOrdreDuJour(command.ordreDuJourId);

    const ordreDuJour = await this.ordreDuJourRepository.find({
      actorId: command.authorId,
      ordreDuJourId: command.ordreDuJourId,
    });
    const propositionIds = new Set(command.propositionIds);
    const actedPropositionIds = await this.actedPropositionsFinder.find({
      propositionIds,
    });
    const sessionPropositionIds = await this.sessions.internalFindSessionNominationFileIds({
      ids: command.propositionIds,
      sessionId: ordreDuJour.sessionId,
    });

    const diff = ordreDuJour.updatePropositions({
      actedPropositionIds,
      authorId: command.authorId,
      propositionIds,
      sessionPropositionIds,
    });

    await this.ordreDuJourRepository.persist(ordreDuJour);

    if (diff.hasAny) await this.invalidateDocsUseCase.handle(diff.procesVerbalInvalidations);
  }

  @Transactional()
  async deleteOrdreDuJour(command: { ordreDuJourId: string }): Promise<void> {
    // the deletion reaches the procès-verbal before the ordre du jour: the ordre du jour is locked first, as everywhere else
    await this.lockOrdreDuJour(command.ordreDuJourId);

    const ordreDuJour = await this.ordreDuJourRepository.find({
      actorId: null,
      ordreDuJourId: command.ordreDuJourId,
    });
    ordreDuJour.delete();
    await this.ordreDuJourRepository.persist(ordreDuJour);
  }

  getOrCreateOrdreDuJourDocument(query: { id: string }): Promise<string> {
    return this.findOrdreDuJourDocumentQuery.handle(query);
  }

  getOrCreateOrdreDuJourDocumentPdf(query: { id: string }): Promise<StreamableFile> {
    return this.findOrdreDuJourDocumentPdfQuery.handle(query);
  }

  detailsSessionOrdreDuJour(query: {
    ordreDuJourId: string;
    sessionId: string;
  }): Promise<DetailedSessionOrdreDuJour> {
    return this.detailsSessionOrdreDuJourQuery.handle(query);
  }

  detailsOrdreDuJourMetadata(query: { ordreDuJourId: string }): Promise<DetailedOrdreDuJourMetadata> {
    return this.detailsOrdreDuJourMetadataQuery.handle(query);
  }

  async validateOrdreDuJour(command: { authorId: string; ordreDuJourId: string }): Promise<void> {
    // rendering and uploading the PDF stay out of the transaction: they would hold a connection for seconds
    await this.findOrdreDuJourDocumentPdfQuery.ensure({ id: command.ordreDuJourId });

    await this.db.withTransaction(async () => {
      // a validation sent twice waits for the first one, then finds the ordre du jour validated
      await this.lockOrdreDuJour(command.ordreDuJourId);

      // the other documents speak of the validated version: a new one brings them its date
      const previousDate = await this.spokenOfDate(command.ordreDuJourId);
      await this.announcingSentenceChanges(command.ordreDuJourId, async () => {
        const ordreDuJour = await this.ordreDuJourRepository.find({
          actorId: command.authorId,
          ordreDuJourId: command.ordreDuJourId,
        });
        ordreDuJour.validate({ at: this.clock.now(), authorId: command.authorId });
        await this.ordreDuJourRepository.persist(ordreDuJour);
      });
      const currentDate = await this.spokenOfDate(command.ordreDuJourId);

      await this.invalidateDocsUseCase.handle([
        ...(previousDate && currentDate && !previousDate.equals(currentDate)
          ? [
              {
                payload: {
                  currentDate: currentDate.toJson(),
                  ordreDuJourId: command.ordreDuJourId,
                  previousDate: previousDate.toJson(),
                },
                type: 'OrdreDuJourDateUpdated' as const,
              },
            ]
          : []),
        { payload: { ordreDuJourId: command.ordreDuJourId }, type: 'OrdreDuJourValidated' },
      ]);
    });
  }

  @Transactional()
  async discardOrdreDuJourDraft(command: { ordreDuJourId: string }): Promise<void> {
    // an update the application makes to the draft lands either before, and the draft changes show it, or after
    await this.lockOrdreDuJour(command.ordreDuJourId);

    await this.announcingSentenceChanges(command.ordreDuJourId, async () => {
      const hasValidatedVersion = await this.ordreDuJourVersionFinder.published({
        ordreDuJourId: command.ordreDuJourId,
      });
      const changes = await this.ordreDuJourVersionFinder.draftChanges({
        ordreDuJourId: command.ordreDuJourId,
      });

      const ordreDuJour = await this.ordreDuJourRepository.find({
        actorId: null,
        ordreDuJourId: command.ordreDuJourId,
      });
      ordreDuJour.discardDraft({ ...changes, hasValidatedVersion: isDefined(hasValidatedVersion) });
      await this.ordreDuJourRepository.persist(ordreDuJour);
    });
  }

  @Transactional()
  async editOrdreDuJourPropositionBlock(command: {
    authorId: string;
    html: string;
    ordreDuJourId: string;
    ordreDuJourPropositionId: bigint;
    outdated: boolean;
  }): Promise<void> {
    await this.lockOrdreDuJour(command.ordreDuJourId);

    await this.announcingSentenceChanges(command.ordreDuJourId, async () => {
      const ordreDuJour = await this.ordreDuJourRepository.find({
        actorId: command.authorId,
        ordreDuJourId: command.ordreDuJourId,
      });
      ordreDuJour.editPropositionBlock({
        authorId: command.authorId,
        html: command.html,
        ordreDuJourPropositionId: command.ordreDuJourPropositionId,
        outdated: command.outdated,
      });
      await this.ordreDuJourRepository.persist(ordreDuJour);
    });
  }

  @Transactional()
  async resetOrdreDuJourPropositionBlock(command: {
    authorId: string;
    ordreDuJourId: string;
    ordreDuJourPropositionId: bigint;
  }): Promise<void> {
    await this.lockOrdreDuJour(command.ordreDuJourId);

    await this.announcingSentenceChanges(command.ordreDuJourId, async () => {
      const ordreDuJour = await this.ordreDuJourRepository.find({
        actorId: command.authorId,
        ordreDuJourId: command.ordreDuJourId,
      });
      ordreDuJour.resetPropositionBlock({ ordreDuJourPropositionId: command.ordreDuJourPropositionId });
      await this.ordreDuJourRepository.persist(ordreDuJour);
    });
  }

  /** a validation or a discard of the draft lands before a change, which then opens a new draft, or after it */
  private async lockOrdreDuJour(ordreDuJourId: string): Promise<void> {
    await this.db.tx.$queryRawTyped(lockOrdresDuJourRawQuery([ordreDuJourId]));
  }

  /**
   * the procès-verbal answers to the ordre du jour its readers see, which is the validated version
   * whenever there is one: writing in a draft says nothing to the procès-verbal until it is validated.
   */
  private async announcingSentenceChanges(
    ordreDuJourId: string,
    operation: () => Promise<void>,
  ): Promise<void> {
    const before = await this.readableSentences(ordreDuJourId);
    await operation();
    const after = await this.readableSentences(ordreDuJourId);

    const changed = new Set([...before.keys(), ...after.keys()]).difference(
      new Set(
        [...after].flatMap(([propositionId, sentence]) =>
          before.get(propositionId) === sentence ? [propositionId] : [],
        ),
      ),
    );

    await this.invalidateDocsUseCase.handle(
      [...changed].map((propositionId) => ({
        payload: { ordreDuJourId, propositionId },
        type: 'OrdreDuJourPropositionBlockEdited',
      })),
    );
  }

  private async spokenOfDate(ordreDuJourId: string): Promise<DateOnly | undefined> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findUniqueOrThrow({
      select: {
        versions: { ...ORDRE_DU_JOUR_CONTENT_VERSIONS, select: { date: true, status: true } },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { id: ordreDuJourId },
    });
    const content = ordreDuJourContentOf(ordreDuJour.versions);

    return content && DateOnly.fromUtcDate(content.date);
  }

  /** the sentence each proposition reads today, empty when the ordre du jour leaves it to the template */
  private async readableSentences(ordreDuJourId: string): Promise<Map<string, string>> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findFirst({
      select: {
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            propositions: { select: { htmlEdited: true, propositionId: true } },
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { id: ordreDuJourId, procesVerbalId: { not: null } },
    });

    return new Map(
      (ordreDuJourContentOf(ordreDuJour?.versions ?? [])?.propositions ?? []).flatMap((proposition) =>
        proposition.propositionId ? [[proposition.propositionId, proposition.htmlEdited ?? ''] as const] : [],
      ),
    );
  }

  detailsOrdreDuJourPropositions(query: {
    ordreDuJourId: string;
  }): Promise<DetailedOrdreDuJourPropositionsDto> {
    return this.detailsOrdreDuJourPropositionsQuery.handle(query);
  }

  detailsOrdreDuJourDocumentBlocks(query: {
    ordreDuJourId: string;
  }): Promise<DetailedOrdreDuJourDocumentBlocksDto> {
    return this.detailsOrdreDuJourDocumentBlocksQuery.handle(query);
  }
}
