import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import z from 'zod';

import { insertJuridictionsRawQuery } from '../../../../generated/prisma/sql';
import { Db } from '../../../framework/database';
import { LolfiJob } from '../lolfi-job.type';

import { JobFileIngestor } from './job-file-ingestor';
import { RawLolfiDate } from './lolfi-ingestor.util';

@Injectable()
export class LolfiJuridictionIngestor {
  private readonly logger = new Logger(LolfiJuridictionIngestor.name);

  constructor(
    private readonly ingestor: JobFileIngestor,
    private readonly db: Db,
  ) {}

  handles(file: LolfiJob['files'][number]): boolean {
    return file.name === 'JURIDICTIONS.xml';
  }

  async ingest(options: {
    job: Pick<LolfiJob, 'id'>;
    file: LolfiJob['files'][number];
  }): Promise<{ success: boolean }> {
    const self = this; // oxlint-disable-line @typescript-eslint/no-this-alias
    const mappingResult = { success: true };

    // oxlint-disable-next-line require-yield
    async function* mapper(source: AsyncIterable<{ data: RawJuridiction; success: boolean }>) {
      const accumulator: RawJuridiction[] = [];

      for await (const { data, success } of source) {
        if (success) accumulator.push(data);

        if (accumulator.length >= 300) {
          await self.flush({
            items: accumulator,
            fileId: options.file.id,
            jobId: options.job.id,
            result: mappingResult,
          });
        }
      }

      if (accumulator.length) {
        await self.flush({
          items: accumulator,
          fileId: options.file.id,
          jobId: options.job.id,
          result: mappingResult,
        });
      }
    }

    const { success } = await this.ingestor.ingest({
      mapper,
      tag: 'juridictions',
      schema: RawJuridictionSchema,
      job: options.job,
      file: options.file,
    });

    return { success: success && mappingResult.success };
  }

  @Transactional(Propagation.RequiresNew)
  private async flush(props: {
    items: RawJuridiction[];
    jobId: number;
    fileId: string;
    result: { success: boolean };
  }) {
    try {
      const unknownJuridictionTypes = await this.db.tx.$queryRawTyped(
        insertJuridictionsRawQuery(props.items),
      );

      if (unknownJuridictionTypes.length === 0) return;

      await this.db.tx.ingestionJobFileMessage.createMany({
        data: unknownJuridictionTypes.map(({ codejur, type_jur }) => ({
          entityId: codejur,
          fileId: props.fileId,
          jobId: props.jobId,
          text: `type de juridiction "${type_jur}" inconnu`,
        })),
      });
    } catch (error) {
      this.logger.error(`Failed flushing JURIDICTION.xml chunk`, error);
      props.result.success = false;
    } finally {
      props.items.length = 0;
    }
  }
}

const RawJuridictionSchema = z.object({
  codejur: z.string().trim().nonempty(),
  type_jur: z.string().trim().nonempty(),
  adr1: z.string().trim().nonempty().nullable(),
  adr2: z.string().trim().nonempty().nullable(),
  arrondissement: z.string().trim().nonempty().nullable(),
  codepos: z.string().trim().nonempty().nullable(),
  date_suppression: RawLolfiDate,
  libelle: z.string().trim().nonempty().nullable(),
  ressort: z.string().trim().nonempty().nullable(),
  ville_jur: z.string().trim().nonempty().nullable(),
  ville: z.string().trim().nonempty().nullable(),
});

type RawJuridiction = z.infer<typeof RawJuridictionSchema>;
