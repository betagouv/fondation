import { pipeline } from 'node:stream/promises';

import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import z from 'zod';
import { fr } from 'zod/locales';

import { describeErrorWithoutSecrets } from '../../../../utils/describe-error-without-secrets';
import { ResultBuilder } from '../../../../utils/result';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import { LolfiJob } from '../lolfi-job.type';
import { LolfiNode, LolfiXmlSaxParser } from '../lolfi-xml-sax-parser';

@Injectable()
export class JobFileIngestor {
  private readonly logger = new Logger(JobFileIngestor.name);

  constructor(
    private readonly clock: Clock,
    private readonly files: Files,
    private readonly db: Db,
  ) {}

  async ingest<T>(options: {
    job: { id: number };
    file: LolfiJob['files'][number];
    tag: string;
    schema: z.ZodType<T>;
    mapper: (item: AsyncIterable<{ data: T; success: boolean }>) => AsyncIterable<unknown>;
    /**
     * Runs once every item is read: when it throws, the file fails
     *
     * @returns why the next job is to read the file again even unchanged, nothing having failed: the file then ends
     * failed, out of the files an unchanged one is compared with, and the job goes on
     */
    beforeSucceeding?: () => Promise<string | undefined>;
  }): Promise<{ success: boolean }> {
    let start: number;
    const { job, file } = options;
    try {
      const startedAt = this.clock.now();
      if (file.sha256 === file.lastSha256) {
        this.logger.log(`${file.name} sha256 did not change. Skipping`);

        return this.succeedJobFile({ file, jobId: job.id, startedAt });
      }

      await this.db.tx.ingestionJobFile.update({
        data: { startedAt, status: 'RUNNING' },
        where: { primaryKey: { fileId: file.id, jobId: job.id } },
      });

      const fileContent$ = await this.files.getFile({ fileId: file.id });
      if (!fileContent$) {
        return this.failJobFile({
          errors: [{ error: `Impossible de récupérer le fichier "${file.name}"` }],
          file,
          jobId: job.id,
        });
      }

      const result = new ResultBuilder<T, { num: number | undefined; error: z.ZodError }>();

      start = performance.now();
      this.logger.log(`Started ingesting ${options.file.name}`);

      const parser = new LolfiXmlSaxParser({ tag: options.tag });
      z.config(fr());

      await pipeline(
        fileContent$,
        parser,
        async function* (source: AsyncIterable<LolfiNode>) {
          for await (const item of source) {
            const parseResult = await options.schema.safeParseAsync(
              Object.fromEntries(item.children.map(({ name, content }) => [name, content])),
            );

            if (!parseResult.success) {
              const num = item.attributes['num'];
              result.fail({ error: parseResult.error, num: Number(num) });
            } else {
              yield {
                data: parseResult.data,
                success: result.success,
              };
            }
          }
        },
        options.mapper,
      );

      if (result.success) {
        const toReadAgain = await options.beforeSucceeding?.();
        if (!toReadAgain) return this.succeedJobFile({ file, jobId: job.id });

        await this.failJobFile({ errors: [{ error: toReadAgain }], file, jobId: job.id });
        return { success: true };
      } else {
        return this.failJobFile({
          errors: result.errors.map((error) => ({
            entityNumber: error.num,
            error: z.prettifyError(error.error),
          })),
          file,
          jobId: job.id,
        });
      }
    } catch (e) {
      return this.failJobFile({
        errors: [{ error: `Erreur technique : ${describeErrorWithoutSecrets(e)}` }],
        file,
        jobId: job.id,
      });
    } finally {
      const duration = start! ? (performance.now() - start).toFixed(2) : null;
      this.logger.log(`Done ingesting ${options.file.name}${duration ? ` (${duration}ms)` : ''}`);
    }
  }

  @Transactional()
  private async succeedJobFile(context: {
    startedAt?: Date;
    jobId: number;
    file: { id: string; name: string };
  }): Promise<{ success: boolean }> {
    return this.db.tx.ingestionJobFile
      .update({
        data: {
          endedAt: this.clock.now(),
          startedAt: context.startedAt,
          status: 'SUCCEEDED',
        },
        where: {
          primaryKey: { fileId: context.file.id, jobId: context.jobId },
        },
      })
      .then(
        () => ({ success: true }),
        (error) => {
          this.logger.error(`Failed succeeding job #${context.jobId} ${context.file.name}`, error);
          return { success: false };
        },
      );
  }

  @Transactional()
  private async failJobFile(context: {
    errors: { entityNumber?: number; error: string }[];
    jobId: number;
    file: { id: string; name: string };
  }): Promise<{ success: false }> {
    this.logger.error(`${context.file.name} failed`);
    await this.db.tx.ingestionJobFile
      .update({
        data: {
          endedAt: this.clock.now(),
          messages: {
            createMany: {
              data: context.errors.map((error) => ({
                entityNumber: error.entityNumber,
                text: error.error,
              })),
            },
          },
          status: 'FAILED',
        },
        where: {
          primaryKey: { fileId: context.file.id, jobId: context.jobId },
        },
      })
      .catch((error) => {
        this.logger.error(`Failed failing job #${context.jobId} ${context.file.name}`, error);
      });

    return { success: false };
  }
}
