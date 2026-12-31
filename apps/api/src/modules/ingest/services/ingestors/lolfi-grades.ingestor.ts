import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import z from 'zod';

import { insertGradesRawQuery } from '../../../../generated/prisma/sql';
import { Db } from '../../../framework/database';
import { LolfiJob } from '../lolfi-job.type';

import { JobFileIngestor } from './job-file-ingestor';

@Injectable()
export class LolfiGradesIngestor {
  private readonly logger = new Logger(LolfiGradesIngestor.name);

  constructor(
    private readonly ingestor: JobFileIngestor,
    private readonly db: Db,
  ) {}

  handles(file: LolfiJob['files'][number]): boolean {
    return file.name === 'GRADES.xml';
  }

  async ingest(options: {
    job: Pick<LolfiJob, 'id'>;
    file: LolfiJob['files'][number];
  }): Promise<{ success: boolean }> {
    const self = this; // oxlint-disable-line @typescript-eslint/no-this-alias
    const mappingResult = { success: true };

    // oxlint-disable-next-line require-yield
    async function* mapper(source: AsyncIterable<{ data: RawGrade; success: boolean }>) {
      const grades = new Map<string, ExtractedGrade>();
      const massGrades = new Map<string, ExtractedMessGrade>();

      for await (const { data, success } of source) {
        if (!success) continue;

        const { grade, libelle, tri, masse_grade, mg_libelle, mg_tri } = data;

        if (!massGrades.has(masse_grade)) {
          massGrades.set(masse_grade, { masse_grade, mg_libelle, mg_tri });
        }

        if (!massGrades.has(grade)) {
          grades.set(grade, { grade, libelle, masse_grade, tri });
        }
      }

      await self.flush({
        fileId: options.file.id,
        grades,
        jobId: options.job.id,
        massGrades,
        result: mappingResult,
      });
    }

    const { success } = await this.ingestor.ingest({
      file: options.file,
      job: options.job,
      mapper,
      schema: RawGradeSchema,
      tag: 'grades',
    });

    return { success: success && mappingResult.success };
  }

  @Transactional()
  private async flush(props: {
    grades: Map<string, ExtractedGrade>;
    massGrades: Map<string, ExtractedMessGrade>;
    jobId: number;
    fileId: string;
    result: { success: boolean };
  }) {
    try {
      const unknownMassGrades = await this.db.tx.$queryRawTyped(
        insertGradesRawQuery([
          ...props.massGrades.values().map((x) => ({
            grade: x.masse_grade,
            libelle: x.mg_libelle,
            masse_grade: null,
            tri: x.mg_tri,
          })),

          ...props.grades.values(),
        ] satisfies (Omit<ExtractedGrade, 'masse_grade'> & {
          masse_grade: string | null;
        })[]),
      );

      if (unknownMassGrades.length === 0) return;

      await this.db.tx.ingestionJobFileMessage.createMany({
        data: unknownMassGrades.map(({ grade, massGrade }) => ({
          entityId: grade,
          fileId: props.fileId,
          jobId: props.jobId,
          text: `masse de grade "${massGrade}" inconnue`,
        })),
      });
    } catch (error) {
      this.logger.error(`Failed flushing GRADES.xml chunk`, error);
      props.result.success = false;
    }
  }
}

const RawGradeSchema = z.object({
  grade: z.string().trim().nonempty(),
  libelle: z.string().trim().nonempty(),
  tri: z.coerce.number().int().gte(-32_768).lte(32_767),

  masse_grade: z.string().trim().nonempty(),
  mg_libelle: z.string().trim().nonempty(),
  mg_tri: z.coerce.number().int().gte(-32_768).lte(32_767),
});

type RawGrade = z.infer<typeof RawGradeSchema>;

type ExtractedGrade = Pick<RawGrade, 'grade' | 'libelle' | 'tri' | 'masse_grade'>;
type ExtractedMessGrade = Pick<RawGrade, 'masse_grade' | 'mg_libelle' | 'mg_tri'>;
