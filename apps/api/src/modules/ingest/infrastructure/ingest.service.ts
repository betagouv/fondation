import { ConflictException, Injectable, Logger } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { describeErrorWithoutSecrets } from '../../../utils/describe-error-without-secrets';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { isExpired } from '../domain/expired-job';
import { withLolfiFileRequirements } from '../domain/requirements';
import { isStale } from '../domain/stale-ingestion';
import { JobRunner } from '../jobs';
import { LolfiFilesIngestor } from '../services/ingestors/lolfi-files.ingestor';
import {
  IngestedLolfiArchive,
  IngestedLolfiArchiveFailed,
  LolfiArchiveIngestor,
} from '../services/lolfi-archive-ingest';

import {
  DetailedLolfiSession,
  InternalDetailsLolfiSessionQuery,
} from './queries/internal-details-lolfi-session.query';

@Injectable()
export class IngestService {
  private readonly logger = new Logger(IngestService.name);

  constructor(
    private readonly clock: Clock,
    private readonly jobs: JobRunner,
    private readonly db: Db,
    private readonly lolfiArchiveIngestor: LolfiArchiveIngestor,
    private readonly lolfiFilesIngestor: LolfiFilesIngestor,
    private readonly internalDetailsLolfiSessionQuery: InternalDetailsLolfiSessionQuery,
  ) {}

  async ingestLolfiFiles(jobId: number, signal: AbortSignal): Promise<{ success: boolean }> {
    return this.lolfiFilesIngestor.ingest(jobId, signal);
  }

  async ingestLolfiArchive(
    archive: Buffer,
    options: { type: string | undefined },
  ): Promise<
    | { id: number; status: 'STARTED' }
    | {
        id: number;
        status: 'FAILED';
        errors: (IngestedLolfiArchiveFailed | { type: 'Unknown'; message: string })[];
      }
  > {
    const runningJob = await this.db.tx.ingestionJob.findFirst({
      select: { id: true, startedAt: true } satisfies Prisma.IngestionJobSelect,
      where: { status: 'RUNNING' },
    });

    if (runningJob) {
      if (!isExpired(runningJob, this.clock.now())) {
        this.logger.error(`Job #${runningJob.id} already running`);
        throw new ConflictException();
      }

      this.logger.warn(`Job #${runningJob.id} has been running for too long. Failing it`);
      await this.expireJob(runningJob.id);
    }

    const start = this.clock.now();
    const result = await this.lolfiArchiveIngestor.ingest(archive, options);

    const jobId = await this.db.withTransaction(() => this.prepareJob({ result, start }));

    if (!result.success) {
      return { errors: result.errors, id: jobId, status: 'FAILED' };
    }

    try {
      const metadata = await this.jobs.runDetached(jobId);
      await this.db.tx.ingestionJob
        .update({
          data: { metadata: metadata.toJSON() },
          where: { id: jobId },
        })
        .catch((error) => {
          this.logger.error(`Failed recording metadata for job #${jobId}`, error);
        });
    } catch (e) {
      await this.db.tx.ingestionJob
        .update({
          data: {
            messages: { create: { text: describeErrorWithoutSecrets(e) } },
            status: 'FAILED',
          },
          where: { id: jobId },
        })
        .catch((prismaError) => {
          this.logger.error(`Failed failing job #${jobId}`, prismaError);
        });

      return {
        errors: [{ message: `Erreur technique`, type: 'Unknown' }],
        id: jobId,
        status: 'FAILED',
      };
    }

    return { id: jobId, status: 'STARTED' };
  }

  private async expireJob(jobId: number): Promise<void> {
    const endedAt = this.clock.now();

    await this.db.tx.ingestionJob.update({
      data: { endedAt, status: 'FAILED' },
      where: { id: jobId },
    });

    await this.db.tx.ingestionJobFile
      .updateMany({
        data: { endedAt, status: 'FAILED' },
        where: { jobId, status: { notIn: ['FAILED', 'SUCCEEDED', 'CANCELED'] } },
      })
      .catch((error) => {
        this.logger.error(`Failed failing the files of job #${jobId}`, error);
      });

    await this.db.tx.ingestionJobMessage
      .create({
        data: { jobId, text: `Ingestion abandonnée : aucun statut final n'a été enregistré` },
      })
      .catch((error) => {
        this.logger.error(`Failed recording the error of job #${jobId}`, error);
      });
  }

  private async prepareJob(props: { start: Date; result: IngestedLolfiArchive }): Promise<number> {
    const now = this.clock.now();
    const job = await this.db.tx.ingestionJob.create({
      data: props.result.success
        ? { status: 'IDLE' }
        : { endedAt: now, startedAt: props.start, status: 'FAILED' },
      select: { id: true } satisfies Prisma.IngestionJobSelect,
    });

    if (props.result.success) {
      await this.db.tx.ingestionJobFile.createMany({
        data: props.result.data.map((file) => ({
          fileId: file.id,
          fileSha256: file.sha256,
          jobId: job.id,
          status: 'IDLE',
        })),
      });

      for (const file of withLolfiFileRequirements(props.result.data)) {
        await this.db.tx.ingestionJobRequirement.createMany({
          data: file.requirements.map(({ requiredFileId }) => ({
            jobFileId: file.id,
            jobId: job.id,
            requiredFileId: requiredFileId,
          })),
        });
      }
    } else {
      await this.db.tx.ingestionJobMessage.createMany({
        data: props.result.errors.map(({ message }) => ({
          jobId: job.id,
          text: message,
        })),
      });
    }

    return job.id;
  }

  async checkIngestionFreshness(): Promise<{ stale: boolean; lastSuccessAt: Date | null }> {
    const lastSucceededJob = await this.db.tx.ingestionJob.findFirst({
      orderBy: { endedAt: 'desc' },
      select: { endedAt: true } satisfies Prisma.IngestionJobSelect,
      where: { status: 'SUCCEEDED' },
    });

    const lastSuccessAt = lastSucceededJob?.endedAt ?? null;

    return { lastSuccessAt, stale: isStale(lastSuccessAt, this.clock.now()) };
  }

  internalDetailsLolfiSession(sessionId: number): Promise<DetailedLolfiSession> {
    return this.internalDetailsLolfiSessionQuery.handle(sessionId);
  }
}
