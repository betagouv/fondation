import { Controller, Get, HttpStatus, Query, UsePipes } from '@nestjs/common';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { HasRole } from '../simple-auth';

import { SearchJuridictionQueryDto } from './infrastructure/dtos/juridictions.dto';
import { JuridictionsService } from './infrastructure/juridictions.service';
import { ListedJuridictions } from './infrastructure/queries/search-juridictions.query';

@Controller('/api/jurisdictions/v1')
export class JuridictionsController {
  constructor(private readonly juridictions: JuridictionsService) {}

  @HasRole('SECRETARIAT_GENERAL')
  @Get()
  @ZodResponse({ type: ListedJuridictions, status: HttpStatus.OK })
  @UsePipes(ZodValidationPipe)
  search(@Query() query: SearchJuridictionQueryDto): Promise<ListedJuridictions> {
    return this.juridictions.search({
      search: query.search,
      includeIds: query.includeIds,
    });
  }
}
