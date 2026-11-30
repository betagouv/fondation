import { Controller, Get, Header, HttpStatus, Query, type StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { FILE_MIME_TYPES } from '../framework/files';
import { ApiPaginated, type Pagination, QueryPagination } from '../framework/pagination';
import { HasRole } from '../simple-auth';

import {
  ListedFollowedUpObservationSessionYearsDto,
  ListedFollowedUpObservationsDto,
  ListFollowedUpObservationsAsExcelQueryDto,
  ListFollowedUpObservationSessionYearsQueryDto,
  ListFollowedUpObservationsQueryDto,
} from './infrastructure/dtos/followed-up-observation.dto';
import { ObservationService } from './observation.service';

@ApiTags('Observations')
@Controller('/api/observations/v1')
export class FollowedUpObservationsController {
  constructor(private readonly observations: ObservationService) {}

  @Get()
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedFollowedUpObservationsDto })
  listFollowedUpObservations(
    @QueryPagination() pagination: Pagination,
    @Query(ZodValidationPipe) query: ListFollowedUpObservationsQueryDto,
  ): Promise<ListedFollowedUpObservationsDto> {
    return this.observations.listFollowedUpObservations({
      filters: {
        followUps: query.followUps,
        formation: query.formation,
        search: query.search ?? null,
        sessionStatuses: query.sessionStatuses,
        sessionYears: query.sessionYears,
        trackingStatuses: query.trackingStatuses,
      },
      pagination,
      sortBy: query.sortBy ?? null,
      sortDesc: query.sortDesc,
    });
  }

  @Get('/export.xlsx')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  listFollowedUpObservationsAsExcel(
    @Query(ZodValidationPipe) query: ListFollowedUpObservationsAsExcelQueryDto,
  ): Promise<StreamableFile> {
    return this.observations.listFollowedUpObservationsAsExcel({
      filters: {
        followUps: query.followUps,
        formation: query.formation ?? null,
        search: query.search ?? null,
        sessionStatuses: query.sessionStatuses,
        sessionYears: query.sessionYears,
        trackingStatuses: query.trackingStatuses,
      },
      sortBy: query.sortBy ?? null,
      sortDesc: query.sortDesc,
    });
  }

  @Get('/session-years')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: ListedFollowedUpObservationSessionYearsDto })
  listFollowedUpObservationSessionYears(
    @Query(ZodValidationPipe) query: ListFollowedUpObservationSessionYearsQueryDto,
  ): Promise<ListedFollowedUpObservationSessionYearsDto> {
    return this.observations.listFollowedUpObservationSessionYears({ formation: query.formation });
  }
}
