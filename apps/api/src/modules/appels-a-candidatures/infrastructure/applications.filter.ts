import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';

import {
  ApplicationClosed,
  ApplicationMismatch,
  ApplicationWithdrawn,
  DeadlinePassed,
  MissingAttachment,
  UnknownAppel,
  UnknownMagistrat,
  UnknownTarget,
} from '../domain/application';
import { FileTooLarge, UnsupportedFormat } from '../domain/application-attachment';

import type { SendApplicationRefusedDto, SendAttachmentRefusedDto } from './application.dto';

type Refusal = SendApplicationRefusedDto['error'] | SendAttachmentRefusedDto['error'];

/** The refusals of the contract, as `{ error }`: the rule keeps its own name as the cause in the request event */
@Injectable()
export class ApplicationsFilter implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler<any>): Observable<any> {
    return next.handle().pipe(
      catchError((err) =>
        throwError(() => {
          const refused = (Exception: typeof NotFoundException, error: Refusal) =>
            // CatchEverythingFilter adds the rest of the answer
            new Exception({ error } satisfies { error: Refusal }, { cause: err });

          if (err instanceof ApplicationMismatch) return refused(BadRequestException, 'APPLICATION_MISMATCH');
          if (err instanceof UnknownAppel) return refused(NotFoundException, 'UNKNOWN_CALL');
          if (err instanceof UnknownMagistrat) return refused(NotFoundException, 'UNKNOWN_MAGISTRAT');
          if (err instanceof UnknownTarget) return refused(ConflictException, 'UNKNOWN_TARGET');
          if (err instanceof DeadlinePassed) return refused(ConflictException, 'DEADLINE_PASSED');
          if (err instanceof ApplicationWithdrawn) return refused(ConflictException, 'APPLICATION_WITHDRAWN');
          if (err instanceof ApplicationClosed) return refused(ConflictException, 'APPLICATION_CLOSED');
          if (err instanceof MissingAttachment) return refused(ConflictException, 'MISSING_ATTACHMENT');
          if (err instanceof FileTooLarge) return refused(PayloadTooLargeException, 'FILE_TOO_LARGE');
          if (err instanceof UnsupportedFormat)
            return refused(UnsupportedMediaTypeException, 'UNSUPPORTED_FORMAT');

          return err;
        }),
      ),
    );
  }
}
