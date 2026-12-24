import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { lockOrdresDuJourRawQuery } from '../../../../../generated/prisma/sql';
import { assertNever } from '../../../../../utils/assert-never';
import { Db } from '../../../../framework/database';
import { DocInvalidation } from '../../../shared/domain/doc-invalidation';
import { DocsNominationFilesFinder } from '../../../shared/infrastructure/finders/docs-nomination-files.finder';
import { namedMembersOf } from '../../../shared/infrastructure/named-members';
import { OrdreDuJourRepository } from '../repositories/ordre-du-jour.repository';

@Injectable()
export class InvalidateOrdresDuJourUseCase {
  constructor(
    private readonly db: Db,
    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,
    private readonly ordreDuJourRepository: OrdreDuJourRepository,
  ) {}

  async handle(invalidation: DocInvalidation): Promise<void> {
    switch (invalidation.type) {
      case 'SessionAffectationVersionPublished':
        return this.updateSessionOrdresDuJourReporters(invalidation);

      case 'MemberRenamed':
        return this.followRenamedMember(invalidation);

      case 'OrdreDuJourDateUpdated':
      case 'OrdreDuJourFileBlockEdited':
      case 'OrdreDuJourNominationFilesUpdated':
      case 'OrdreDuJourValidated':
      case 'NominationFilesOutcomeUpdated':
      case 'NominationFilesRecusalsUpdated':
      case 'SessionDateUpdated':
        return;

      default:
        return assertNever(invalidation);
    }
  }

  private async updateSessionOrdresDuJourReporters(
    invalidation: Extract<DocInvalidation, { type: 'SessionAffectationVersionPublished' }>,
  ): Promise<void> {
    const { sessionId } = invalidation.payload;

    // a draft discarded meanwhile hands back the files of its validated version: they are read after the lock
    const sessionOrdresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: { id: true } satisfies Prisma.OrdreDuJourSelect,
      where: { sessionId },
    });
    await this.db.tx.$queryRawTyped(lockOrdresDuJourRawQuery(sessionOrdresDuJour.map(({ id }) => id)));

    const ordresDuJour = await this.db.tx.ordreDuJourVersion.findMany({
      distinct: ['ordreDuJourId'],
      orderBy: { version: 'desc' },
      select: {
        nominationFiles: { select: { nominationFileId: true } },
        ordreDuJourId: true,
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { ordreDuJour: { sessionId } },
    });

    await this.updateReporters({ ordresDuJour, sessionId });
  }

  /**
   * a validated ordre du jour keeps the name it was sent with: only the drafts naming the member follow.
   * TODO: see InvalidateOfficialReportUseCase.mapMemberRenamed, which finds the reports naming the member
   */
  private async followRenamedMember(
    invalidation: Extract<DocInvalidation, { type: 'MemberRenamed' }>,
  ): Promise<void> {
    const member = [{ id: invalidation.payload.userId }];

    // a draft opened meanwhile copies the old name from its validated version: every ordre du jour naming the
    // member is locked, in one sorted batch, before its drafts are read
    const namingOrdresDuJour = await this.db.tx.ordreDuJourVersion.findMany({
      distinct: ['ordreDuJourId'],
      select: { ordreDuJourId: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: {
        OR: [
          { presidentDeSeanceId: invalidation.payload.userId },
          { nominationFiles: { some: { reporters: { array_contains: member } } } },
        ],
      },
    });
    await this.db.tx.$queryRawTyped(
      lockOrdresDuJourRawQuery(namingOrdresDuJour.map(({ ordreDuJourId }) => ordreDuJourId)),
    );

    const files = await this.db.tx.ordreDuJourNominationFile.findMany({
      select: {
        nominationFileId: true,
        version: { select: { ordreDuJour: { select: { sessionId: true } }, ordreDuJourId: true } },
      } satisfies Prisma.OrdreDuJourNominationFileSelect,
      where: {
        reporters: { array_contains: member },
        version: { status: 'DRAFT' },
      },
    });

    const filesPerSession = Map.groupBy(files, ({ version }) => version.ordreDuJour.sessionId);
    for (const [sessionId, sessionFiles] of filesPerSession) {
      const filesPerOrdreDuJour = Map.groupBy(sessionFiles, ({ version }) => version.ordreDuJourId);

      await this.updateReporters({
        ordresDuJour: [...filesPerOrdreDuJour].map(([ordreDuJourId, nominationFiles]) => ({
          nominationFiles,
          ordreDuJourId,
        })),
        sessionId,
      });
    }

    await this.followRenamedPresidentDeSeance(invalidation.payload);
  }

  /** a new titre de déport sends the same invalidation: only the drafts signed with another name are loaded */
  private async followRenamedPresidentDeSeance(member: { userId: string }): Promise<void> {
    const presidentDeSeance = await this.db.tx.user.findUniqueOrThrow({
      select: { firstName: true, id: true, lastName: true } satisfies Prisma.UserSelect,
      where: { id: member.userId },
    });

    const drafts = await this.db.tx.ordreDuJourVersion.findMany({
      select: { ordreDuJourId: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: {
        OR: [
          { presidentDeSeanceFirstName: { not: presidentDeSeance.firstName } },
          { presidentDeSeanceLastName: { not: presidentDeSeance.lastName } },
        ],
        presidentDeSeanceId: presidentDeSeance.id,
        status: 'DRAFT',
      },
    });

    for (const { ordreDuJourId } of drafts) {
      const ordreDuJour = await this.ordreDuJourRepository.find({ actorId: null, ordreDuJourId });
      ordreDuJour.followPresidentDeSeanceName(presidentDeSeance);
      await this.ordreDuJourRepository.persist(ordreDuJour);
    }
  }

  private async updateReporters(command: {
    ordresDuJour: readonly {
      nominationFiles: readonly { nominationFileId: string | null }[];
      ordreDuJourId: string;
    }[];
    sessionId: string;
  }): Promise<void> {
    const nominationFileIdsOf = (files: readonly { nominationFileId: string | null }[]) =>
      files.flatMap(({ nominationFileId }) => nominationFileId ?? []);

    const { items } = await this.docsNominationFilesFinder.find({
      ids: [
        ...new Set(
          command.ordresDuJour.flatMap(({ nominationFiles }) => nominationFileIdsOf(nominationFiles)),
        ),
      ],
      sessionId: command.sessionId,
    });
    const nominationFilesPerId = new Map(items.map((file) => [file.id, file]));

    for (const { ordreDuJourId, nominationFiles: ordreDuJourFiles } of command.ordresDuJour) {
      const nominationFiles = nominationFileIdsOf(ordreDuJourFiles).flatMap((id) => {
        const file = nominationFilesPerId.get(id);
        return file ? [{ id, reporters: namedMembersOf(file.reporters) }] : [];
      });

      const ordreDuJour = await this.ordreDuJourRepository.find({ actorId: null, ordreDuJourId });
      ordreDuJour.updateFilesReporters({ nominationFiles });
      await this.ordreDuJourRepository.persist(ordreDuJour);
    }
  }
}
