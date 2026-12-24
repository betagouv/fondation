import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiProduces, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { createdDocument, LogAction, presentationPlanOfRoute } from '../../action-log';
import { ApiPaginated, Pagination, QueryPagination } from '../../framework/pagination';
import { AuthedUser, HasRole } from '../../simple-auth';
import { FoundOrdresDuJourDto } from '../shared/infrastructure/finders/ordre-du-jour.finder';

import {
  CreatedJusticePresentationPlanDto,
  CreateOrUpdateJusticePresentationPlanDto,
  PresentPlanDto,
} from './infrastructure/presentation-plans.dto';
import { PresentationPlansFilter } from './infrastructure/presentation-plans.filter';
import { DetailedPresentationPlanMetadataDto } from './infrastructure/queries/details-presentation-plan-metadata.query';
import { DetailedPresentationPlanPdfDocumentDto } from './infrastructure/queries/details-presentation-plan-pdf-document.query';
import { ListedNonPresentedPlansDto } from './infrastructure/queries/list-non-presented-plans.query';
import { ListedPresentedPlansDto } from './infrastructure/queries/list-presented-plans.query';
import { PresentationPlansService } from './presentation-plans.service';

@ApiTags('Docs')
@Controller('/api/docs/v1')
@UseInterceptors(PresentationPlansFilter)
export class PresentationPlansController {
  constructor(private readonly presentationPlans: PresentationPlansService) {}

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/presentation-plans/ordres-du-jour')
  @ApiQuery({ name: 'ignore', required: false, type: 'string', format: 'uuid' })
  @ZodResponse({ status: HttpStatus.OK, type: FoundOrdresDuJourDto })
  listPresentationPlanOrdresDuJour(
    @Query('ignore', new ParseUUIDPipe({ optional: true }))
    ignorePlanId: string | undefined,
  ): Promise<FoundOrdresDuJourDto> {
    return this.presentationPlans.findPresentationPlanOrdresDuJour({ ignorePlanId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/presentation-plans/:planId.html')
  @ApiProduces('text/html')
  @ApiResponse({ content: { 'text/html': {} } })
  generatePresentationPlanHtml(@Param('planId') planId: string): Promise<string> {
    return this.presentationPlans.findPresentationPlanDocument({ id: planId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Post('/presentation-plans/:planId/validation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_VALIDATED', presentationPlanOfRoute)
  validatePresentationPlan(
    @Param('planId', ParseUUIDPipe) planId: string,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.presentationPlans.validatePresentationPlan({ id: planId, validatorId: user.id });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/presentation-plans/presented')
  @ApiPaginated()
  @ZodResponse({ type: ListedPresentedPlansDto, status: HttpStatus.OK })
  listPresentedPlans(@QueryPagination() pagination: Pagination): Promise<ListedPresentedPlansDto> {
    return this.presentationPlans.listPresentedPlans({ pagination });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/presentation-plans/:planId')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DetailedPresentationPlanMetadataDto,
  })
  detailsPresentationPlanMetadata(
    @Param('planId') planId: string,
  ): Promise<DetailedPresentationPlanMetadataDto> {
    return this.presentationPlans.detailsPresentationPlanMetadata({ id: planId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Post('/presentation-plans')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: CreatedJusticePresentationPlanDto,
  })
  @UsePipes(ZodValidationPipe)
  @LogAction('DOCUMENT_CREATED', createdDocument('PRESENTATION_PLAN'))
  createJusticePresentationPlan(
    @Body() body: CreateOrUpdateJusticePresentationPlanDto,
    @AuthedUser() user: { id: string },
  ): Promise<CreatedJusticePresentationPlanDto> {
    return this.presentationPlans.createPresentationPlan({ ...body, authorId: user.id });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Put('/presentation-plans/:planId')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_METADATA_UPDATED', presentationPlanOfRoute)
  updateJusticePresentationPlan(
    @Param('planId') planId: string,
    @Body() body: CreateOrUpdateJusticePresentationPlanDto,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.presentationPlans.updatePresentationPlan({ ...body, id: planId, authorId: user.id });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/presentation-plans/:planId/url')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DetailedPresentationPlanPdfDocumentDto,
  })
  detailsJusticePresentationPlanPdfDocument(
    @Param('planId') planId: string,
  ): Promise<DetailedPresentationPlanPdfDocumentDto> {
    return this.presentationPlans.detailsPresentationPlanPdfDocument({ id: planId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Patch('/presentation-plans/:planId/html')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    requestBody: {
      content: {
        'multipart/form-data': {
          encoding: { html: { contentType: 'text/html' } },
          schema: { type: 'object', properties: { html: { type: 'string', format: 'binary' } } },
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('html', {
      limits: { fileSize: 5_242_880 /* 5Mo */ },
      fileFilter: (_req, file, cb) => cb(null, file.mimetype === 'text/html'),
    }),
  )
  @LogAction('DOCUMENT_CONTENT_UPDATED', presentationPlanOfRoute)
  updatePresentationPlanHtml(
    @Param('planId') planId: string,
    @UploadedFile() file: Express.Multer.File,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.presentationPlans.updatePresentationPlanHtml({
      authorId: user.id,
      html: file.buffer,
      id: planId,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/presentation-plans/:planId/document')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', presentationPlanOfRoute)
  resetPresentationPlanDocument(
    @Param('planId') planId: string,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.presentationPlans.resetPresentationPlanDocument({ authorId: user.id, id: planId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/presentation-plans/:planId')
  @HttpCode(HttpStatus.NO_CONTENT)
  // a notice has no session to read before it goes
  @LogAction('DOCUMENT_DELETED', presentationPlanOfRoute)
  deleteJusticePresentationPlan(@Param('planId') planId: string): Promise<void> {
    return this.presentationPlans.deletePresentationPlan({ id: planId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/presentation-plans')
  @ZodResponse({ type: ListedNonPresentedPlansDto, status: HttpStatus.OK })
  listNonPresentedPlans(): Promise<ListedNonPresentedPlansDto> {
    return this.presentationPlans.listNonPresentedPlans();
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Put('/presentation-plans/:planId/presentation')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('PRESENTATION_PLAN_PRESENTED', presentationPlanOfRoute)
  presentPlan(
    @Param('planId') planId: string,
    @Body() body: PresentPlanDto,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.presentationPlans.presentPlan({ id: planId, endTime: body.endTime, presenterId: user.id });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/presentation-plans/:planId/presentation')
  @HttpCode(HttpStatus.NO_CONTENT)
  unPresentPlan(@Param('planId') planId: string): Promise<void> {
    return this.presentationPlans.unPresentPlan({ id: planId });
  }
}
