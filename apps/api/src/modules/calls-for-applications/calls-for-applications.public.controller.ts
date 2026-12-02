import { Controller, Get, Header, HttpStatus } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import * as time from '../../utils/time';
import { HasApiScope } from '../api-clients';

import { CallsForApplicationsService } from './calls-for-applications.service';
import { ListedPublishedCallsForApplicationsDto } from './infrastructure/queries/list-published-calls-for-applications.query';

@ApiTags('Calls for applications')
@Controller('/api/public/v1')
export class CallsForApplicationsPublicController {
  constructor(private readonly callsForApplications: CallsForApplicationsService) {}

  @HasApiScope('calls-for-applications:read')
  @Get('/calls-for-applications')
  @ZodResponse({ status: HttpStatus.OK, type: ListedPublishedCallsForApplicationsDto })
  // The site reads the list again every 5 minutes
  @Header('Cache-Control', `private, max-age=${(5 * time.MINUTES) / time.SECONDS}`)
  listPublishedCallsForApplications(): Promise<ListedPublishedCallsForApplicationsDto> {
    return this.callsForApplications.listPublishedCallsForApplications();
  }
}
