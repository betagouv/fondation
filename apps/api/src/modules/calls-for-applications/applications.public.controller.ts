import {
  BadRequestException,
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { DateOnly } from '../../utils/date-only';
import { HasApiScope } from '../api-clients';
import { FILE_MIME_TYPES } from '../framework/files';
import { WideEvent } from '../framework/wide-event';

import { CallsForApplicationsService } from './calls-for-applications.service';
import {
  APPLICATION_ATTACHMENT_FORMATS,
  APPLICATION_ATTACHMENT_MAX_BYTES,
} from './domain/application-attachment';
import {
  InvalidApplicationDto,
  SendApplicationDto,
  SendApplicationRefusedDto,
  SendAttachmentRefusedDto,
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
    description:
      'The call no longer takes this application, the application is withdrawn or closed by the nomination of the ' +
      '_Magistrat_, or the file it cites has not come in',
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
      attachment: body.attachment,
      callId: body.callForApplications.id,
      changedAt: new Date(body.changedAt),
      comment: body.comment,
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

  @HasApiScope('applications:write')
  @Put('/attachments/:attachmentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  @ApiConsumes(...APPLICATION_ATTACHMENT_FORMATS.map((format) => FILE_MIME_TYPES[format]))
  @ApiBody({
    description:
      `The content of the file, ${APPLICATION_ATTACHMENT_MAX_BYTES} bytes (100 MiB) at most, with or without a ` +
      '`Content-Length`. Fondation reads no `Content-Disposition`: the name of the file comes with the application ' +
      'that cites it (`attachment.name`). Nor does it check which _Magistrat_ sends it. Proposed, ' +
      'to be agreed: Fondation answers within 120 seconds, which the site waits before it sends the file again; ' +
      'and it deletes a file no application cites 7 days after its reception, after which an application citing ' +
      'it is refused (`MISSING_ATTACHMENT`) until the file is sent again',
    schema: { format: 'binary', type: 'string' },
  })
  @ApiNoContentResponse({
    description:
      'Stored, or ignored when Fondation already has an attachment with this identifier: it keeps the first ' +
      'content it received, without reading nor comparing the new one. Its `Content-Type` and its ' +
      '`Content-Length` are checked before, even then: a file sent again in another format or over the limit is ' +
      'refused (415 or 413)',
  })
  @ApiBadRequestResponse({ description: 'The identifier is not a UUID', type: InvalidApplicationDto })
  @ZodResponse<any>({
    description: `The file is over ${APPLICATION_ATTACHMENT_MAX_BYTES} bytes: nothing is kept of it`,
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    type: SendAttachmentRefusedDto,
  })
  @ZodResponse<any>({
    description: 'The file is of none of the formats the route takes: nothing is kept of it',
    status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    type: SendAttachmentRefusedDto,
  })
  async sendAttachment(
    @Param(
      'attachmentId',
      new ParseUUIDPipe({ exceptionFactory: (message) => new BadRequestException({ message }) }),
    )
    attachmentId: string,
    @Headers('content-length') contentLength: string | undefined,
    @Headers('content-type') contentType: string | undefined,
    // read as a stream, never whole in memory: Nest parses JSON and forms only
    @Req() request: ExpressRequest,
  ): Promise<void> {
    try {
      const outcome = await this.callsForApplications.receiveAttachment({
        content: request,
        contentLength: contentLength === undefined ? undefined : Number(contentLength),
        contentType,
        id: attachmentId,
      });
      this.wideEvent.set({ 'fondation.attachment.outcome': outcome });
    } catch (error) {
      if (!request.complete) {
        // The site went away in the middle of the file, as it does past its 120 s: nobody is left to answer, and it is
        // no failure of Fondation. The request event tells it already (fondation.request.interrupted)
        if (request.res?.destroyed) return;
        // answered before the end of the body: Node would otherwise wait for the rest on this connection
        request.res?.setHeader('Connection', 'close');
      }
      throw error;
    }
  }
}
