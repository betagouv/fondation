import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';

import { assertNever } from '../../../utils/assert-never';
import { CannotScheduleObservantAudition, type UnschedulableReason } from '../domain/observant-audition';
import { ObservationAlreadyExist, ObservationAttachmentsLocked } from '../domain/observation';
import { ObservationFollowUpRequiresComment } from '../domain/observation-follow-up';

@Injectable()
export class ObservationsFilter implements NestInterceptor {
  private readonly logger = new Logger(ObservationsFilter.name);

  intercept(_ctx: ExecutionContext, next: CallHandler<any>): Observable<any> {
    return next.handle().pipe(
      catchError((err) =>
        throwError(() => {
          if (err instanceof ObservationAlreadyExist) {
            this.logger.warn(
              `Observation already exist (magistratId=${err.magistratId}, nominationFileIds=${err.nominationFileIds.join(',')})`,
            );

            return new ConflictException({
              validationError: `Une observation de ce magistrat existe déjà pour ce dossier`,
            });
          }

          // the dossier got figé after the page loaded: the client reloads what it shows
          if (err instanceof ObservationAttachmentsLocked) {
            return new ConflictException({
              validationError: `Le dossier a été figé entre-temps : ses pièces jointes ne se renomment ni ne se retirent plus.`,
            });
          }

          if (err instanceof CannotScheduleObservantAudition) {
            return new BadRequestException({ validationErrors: [unschedulableAuditionMessage(err.reason)] });
          }

          if (err instanceof ObservationFollowUpRequiresComment) {
            return new BadRequestException({ validationErrors: [`cette suite demande un commentaire`] });
          }

          return err;
        }),
      ),
    );
  }
}

function unschedulableAuditionMessage(reason: UnschedulableReason): string {
  switch (reason) {
    case 'FINAL_OUTCOME':
      return `impossible de programmer l'audition : tous les dossiers observés ont une issue considérée comme étant définitive`;
    case 'LOCKED':
      return `impossible de programmer l'audition : les dossiers observés ne sont plus modifiables`;
    case 'NOT_IN_PROGRESS':
      return `impossible de programmer l'audition : aucun dossier observé n'est encore en traitement`;
    default:
      return assertNever(reason);
  }
}
