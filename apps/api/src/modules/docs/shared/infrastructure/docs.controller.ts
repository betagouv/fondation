import { Body, Controller, Get, HttpStatus, Param, Post, Query, UsePipes } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { AuthedUser, HasRole } from '../../../simple-auth';
import { DocsService } from '../../docs.service';

import {
  CreatedRepresentantDsjDto,
  CreateRepresentantDsjDto,
  FindDocsMembresQueryDto,
  FoundDocsMembresDto,
  SearchRepresentantsDsjQueryDto,
} from './docs.dto';
import { FoundOrdreDuJourPropositions } from './finders/docs-propositions.finder';
import { FoundRepresentantsDsjDto } from './queries/find-representants-dsj.query';
import { FoundSessionDocsDto } from './queries/find-session-docs.query';
import { DocGenerationSessionReadinessDto } from './queries/is-session-ready-for-doc-generation.query';
import { ListedSecretairesDeSeanceDto } from './queries/list-secretaires-de-seance.query';

@ApiTags('Docs')
@Controller('/api/docs/v1')
export class DocsController {
  constructor(private readonly docs: DocsService) {}

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/secretaires-de-seance')
  @ZodResponse({
    status: HttpStatus.OK,
    type: ListedSecretairesDeSeanceDto,
  })
  listSecretairesDeSeance(): Promise<ListedSecretairesDeSeanceDto> {
    return this.docs.listSecretairesDeSeance();
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/representants-dsj')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.OK, type: FoundRepresentantsDsjDto })
  searchRepresentantDsj(@Query() query: SearchRepresentantsDsjQueryDto): Promise<FoundRepresentantsDsjDto> {
    return this.docs.searchRepresentantsDsj({ search: query.search });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/representants-dsj')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: CreatedRepresentantDsjDto,
  })
  createRepresentantDsj(
    @AuthedUser() user: { id: string },
    @Body() { name }: CreateRepresentantDsjDto,
  ): Promise<CreatedRepresentantDsjDto> {
    return this.docs.createRepresentantDsj({ authorId: user.id, name });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/membres')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.OK, type: FoundDocsMembresDto })
  findDocsMembres(@Query() query: FindDocsMembresQueryDto): Promise<FoundDocsMembresDto> {
    return this.docs.findDocsMembres(query);
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/sessions/:sessionId/docs')
  @ZodResponse({ status: HttpStatus.OK, type: FoundSessionDocsDto })
  findSessionDocs(@Param('sessionId') sessionId: string): Promise<FoundSessionDocsDto> {
    return this.docs.findSessionDocs({ sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/sessions/:sessionId/readiness')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DocGenerationSessionReadinessDto,
  })
  isSessionReadyForDocGeneration(
    @Param('sessionId') sessionId: string,
  ): Promise<DocGenerationSessionReadinessDto> {
    return this.docs.isSessionReadyForDocGeneration({ sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/sessions/:sessionId/propositions')
  @ZodResponse({ status: HttpStatus.OK, type: FoundOrdreDuJourPropositions })
  findOrdreDuJourPropositions(@Param('sessionId') sessionId: string): Promise<FoundOrdreDuJourPropositions> {
    return this.docs.findDocsPropositions({ sessionId });
  }
}
