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
  CandidatureClosed,
  CandidatureMismatch,
  CandidatureWithdrawn,
  DeadlinePassed,
  MissingAttachment,
  UnknownAppel,
  UnknownMagistrat,
  UnknownTarget,
} from '../domain/candidature';
import { FileTooLarge, UnsupportedFormat } from '../domain/candidature-attachment';

import type { SendAttachmentRefusedDto, SendCandidatureRefusedDto } from './candidature.dto';

type Refusal = SendCandidatureRefusedDto['error'] | SendAttachmentRefusedDto['error'];

/** The refusals of the contract, as `{ error }`: the rule keeps its own name as the cause in the request event */
@Injectable()
export class CandidaturesFilter implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler<any>): Observable<any> {
    return next.handle().pipe(
      catchError((err) =>
        throwError(() => {
          const refused = (Exception: typeof NotFoundException, error: Refusal) =>
            // CatchEverythingFilter adds the rest of the answer
            new Exception({ error } satisfies { error: Refusal }, { cause: err });

          if (err instanceof CandidatureMismatch) return refused(BadRequestException, 'CANDIDATURE_MISMATCH');
          if (err instanceof UnknownAppel) return refused(NotFoundException, 'UNKNOWN_APPEL');
          if (err instanceof UnknownMagistrat) return refused(NotFoundException, 'UNKNOWN_MAGISTRAT');
          if (err instanceof UnknownTarget) return refused(ConflictException, 'UNKNOWN_TARGET');
          if (err instanceof DeadlinePassed) return refused(ConflictException, 'DEADLINE_PASSED');
          if (err instanceof CandidatureWithdrawn) return refused(ConflictException, 'CANDIDATURE_WITHDRAWN');
          if (err instanceof CandidatureClosed) return refused(ConflictException, 'CANDIDATURE_CLOSED');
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
