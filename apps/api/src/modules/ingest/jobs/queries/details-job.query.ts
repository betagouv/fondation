import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { PrismaJobStatusEnum, PrismaSeverityEnum } from '../../../../generated/prisma/enums';
import { Db } from '../../../framework/database';

@Injectable()
export class DetailsJobQuery {
  constructor(private readonly db: Db) {}

  async handle(query: { jobId: number }): Promise<DetailedJobDto> {
    const job = await this.db.tx.ingestionJob.findUnique({
      select: {
        createdAt: true,
        endedAt: true,
        files: {
          select: {
            endedAt: true,
            file: { select: { name: true } },
            fileId: true,
            fileSha256: true,
            messages: {
              orderBy: { id: 'asc' },
              select: {
                entityId: true,
                entityNumber: true,
                severity: true,
                text: true,
              },
            },
            requirements: { select: { requiredFileId: true } },
            startedAt: true,
            status: true,
          },
        },
        id: true,
        messages: { orderBy: { id: 'asc' }, select: { severity: true, text: true } },
        startedAt: true,
        status: true,
      } satisfies Prisma.IngestionJobSelect,
      where: { id: query.jobId },
    });

    if (!job) throw new NotFoundException();

    return {
      ...job,
      createdAt: job.createdAt.toISOString() ?? null,
      endedAt: job.endedAt?.toISOString() ?? null,
      files: job.files.map(({ fileId, file: storedFile, ...file }) => ({
        ...file,
        endedAt: file.endedAt?.toISOString() ?? null,
        id: fileId,
        name: storedFile.name,
        startedAt: file.startedAt?.toISOString() ?? null,
      })),
      startedAt: job.startedAt?.toISOString() ?? null,
    };
  }
}

export class DetailedJobDto extends createZodDto(
  z.object({
    createdAt: z.iso.datetime(),
    endedAt: z.iso.datetime().nullable(),
    files: z.array(
      z.object({
        endedAt: z.iso.datetime().nullable(),
        fileSha256: z.string(),
        id: z.string(),
        messages: z.array(
          z.object({
            entityId: z.string().nullable(),
            entityNumber: z.number().nullable(),
            severity: z.enum(PrismaSeverityEnum),
            text: z.string(),
          }),
        ),
        name: z.string(),
        requirements: z.array(z.object({ requiredFileId: z.string() })),
        startedAt: z.iso.datetime().nullable(),
        status: z.enum(PrismaJobStatusEnum),
      }),
    ),
    id: z.number(),
    messages: z.array(z.object({ severity: z.enum(PrismaSeverityEnum), text: z.string() })),
    startedAt: z.iso.datetime().nullable(),
    status: z.enum(PrismaJobStatusEnum),
  }),
) {}
