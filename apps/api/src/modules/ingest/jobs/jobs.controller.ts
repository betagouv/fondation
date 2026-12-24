import { Controller, Get, HttpStatus, Param, Query, UsePipes } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { PrismaJobStatusEnum } from '../../../generated/prisma/enums';
import { ApiPaginated, Pagination, QueryPagination } from '../../framework/pagination';
import { ParseInt32Pipe } from '../../framework/pipes';
import { HasRole } from '../../simple-auth';

import { ListJobsQueryDto } from './jobs.dto';
import { JobsService } from './jobs.service';
import { DetailedJobDto } from './queries/details-job.query';
import { PaginatedJobsDto } from './queries/list-jobs.query';

@Controller('/api/jobs/v1')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  @HasRole('ADMIN')
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ApiQuery({
    name: 'statuses',
    required: false,
    isArray: true,
    enum: PrismaJobStatusEnum,
    enumName: 'JobStatusEnum',
  })
  @ZodResponse({ status: HttpStatus.OK, type: PaginatedJobsDto })
  listJobs(
    @QueryPagination() pagination: Pagination,
    @Query() query: ListJobsQueryDto,
  ): Promise<PaginatedJobsDto> {
    return this.jobs.listJobs({ pagination, statuses: query.statuses ?? [] });
  }

  @Get('/:jobId')
  @HasRole('ADMIN')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedJobDto })
  detailsJob(@Param('jobId', ParseInt32Pipe) jobId: number): Promise<DetailedJobDto> {
    return this.jobs.detailsJob({ jobId });
  }
}
