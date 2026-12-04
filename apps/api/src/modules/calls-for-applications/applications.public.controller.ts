import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { DateOnly } from '../../utils/date-only';
import { HasApiScope } from '../api-clients';
import { WideEvent } from '../framework/wide-event';

import { CallsForApplicationsService } from './calls-for-applications.service';
import {
  InvalidApplicationDto,
  SendApplicationDto,
  SendApplicationRefusedDto,
} from './infrastructure/application.dto';
import { ApplicationsFilter } from './infrastructure/applications.filter';

@ApiTags('Applications')
@UseInterceptors(ApplicationsFilter)
@Controller('/api/public/v1')
export class ApplicationsPublicController {
  constructor(
    private readonly callsForApplications: CallsForApplicationsService,
    private readonly wideEvent: WideEvent,
  ) {}

  @HasApiScope('applications:write')
  @Put('/applications/:applicationId')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  @ApiNoContentResponse({
    description:
      'Stored, or ignored when Fondation already has a change of this application made at the same millisecond or ' +
      'later (see `changedAt`), or when it withdraws an application already withdrawn: nothing to do either way',
  })
  @ApiExtraModels(InvalidApplicationDto)
  @ApiBadRequestResponse({
    description:
      'Two forms, told apart by `error`:\n' +
      '- `{ error: "APPLICATION_MISMATCH" }`: the sending changes the call, the post or the _Magistrat_ of the ' +
      'application\n' +
      '- `{ message }`, without `error`: the identifier is not a UUID, or the body does not follow its schema (then ' +
      'with `errors`)',
    schema: {
      oneOf: [
        // the name nestjs-zod gives the schema of the `@ZodResponse` below, which this one must not duplicate
        { $ref: `${getSchemaPath(SendApplicationRefusedDto)}_Output` },
        { $ref: getSchemaPath(InvalidApplicationDto) },
      ],
    },
  })
  @ZodResponse<any>({
    description: 'The call or the _Magistrat_ is unknown',
    status: HttpStatus.NOT_FOUND,
    type: SendApplicationRefusedDto,
  })
  @ZodResponse<any>({
    description: 'The call no longer takes this application, or the application is withdrawn',
    status: HttpStatus.CONFLICT,
    type: SendApplicationRefusedDto,
  })
  async sendApplication(
    // Without the `error: 'Bad Request'` of Nest, which a refusal of the contract would be mistaken for
    @Param(
      'applicationId',
      new ParseUUIDPipe({ exceptionFactory: (message) => new BadRequestException({ message }) }),
    )
    applicationId: string,
    @Body() body: SendApplicationDto,
  ): Promise<void> {
    // The body never goes to the request event: it names the magistrat, its family and its contacts
    const outcome = await this.callsForApplications.sendApplication({
      callId: body.callForApplications.id,
      changedAt: new Date(body.changedAt),
      contact: body.contact,
      id: applicationId,
      magistratId: body.magistrat.id,
      magistratStatus: body.magistratStatus,
      priorProfession: body.priorProfession && {
        ...body.priorProfession,
        endedOn: DateOnly.fromString(body.priorProfession.endedOn, 'yyyy-MM-dd'),
      },
      relatedMagistrats: body.relatedMagistrats,
      spouse: body.spouse,
      status: body.status,
      submittedAt: new Date(body.submittedAt),
      targetId: body.target.id,
    });
    this.wideEvent.set({ 'fondation.application.outcome': outcome });
  }
}
