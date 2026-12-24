import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';

import {
  OrdreDuJourIsNotCompatibleWithPresentationPlan,
  EmptyOrdreDuJourList,
  EmptyPresentationPlanMemberList,
  JusticePresentationPlanAlreadyPresented,
  JusticePresentationPlanAlreadyValidated,
  JusticePresentationPlanChangedWhileValidated,
  JusticePresentationPlanEndTimeShouldBeBeforeStartTime,
  JusticePresentationPlanNotPresented,
  JusticePresentationPlanNotValidated,
  PresentationPlanOrdreDuJourAlreadyReported,
  UnknownPresentationPlanPresidentDeSeance,
  UnknownPresentationPlanSecretaireDeSeance,
} from '../domain/justice-presentation-plan';

@Injectable()
export class PresentationPlansFilter implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler<any>): Observable<any> | Promise<Observable<any>> {
    return next.handle().pipe(
      catchError((err) =>
        throwError(() => {
          if (err instanceof UnknownPresentationPlanPresidentDeSeance) {
            return new BadRequestException({
              validationError: `Le président n'est pas un membre`,
            });
          }

          if (err instanceof UnknownPresentationPlanSecretaireDeSeance) {
            return new BadRequestException({
              validationError: `Le secrétaire n'existe pas`,
            });
          }

          if (err instanceof EmptyOrdreDuJourList) {
            return new BadRequestException({
              validationError: `Au moins un ordre du jour doit être sélectionné`,
            });
          }

          if (err instanceof EmptyPresentationPlanMemberList) {
            return new BadRequestException({
              validationError: `Au moins un membre autre que le président doit être présent`,
            });
          }

          if (err instanceof OrdreDuJourIsNotCompatibleWithPresentationPlan) {
            return new BadRequestException({
              validationError: `Tous les ordre du jour doivent concerner la même formation`,
            });
          }

          if (err instanceof JusticePresentationPlanEndTimeShouldBeBeforeStartTime) {
            return new BadRequestException({
              validationError: `L'heure de fin de séance, doit être après l'heure de début de séance`,
            });
          }

          if (err instanceof JusticePresentationPlanNotValidated) {
            return new BadRequestException({
              validationError: `La notice doit être validée avant d'être restituée`,
            });
          }

          if (err instanceof JusticePresentationPlanAlreadyPresented) {
            return new BadRequestException({
              validationError: `Une notice restituée ne peut plus être modifiée`,
            });
          }

          if (err instanceof JusticePresentationPlanNotPresented) {
            return new BadRequestException({
              validationError: `La notice n'a pas été restituée`,
            });
          }

          if (err instanceof PresentationPlanOrdreDuJourAlreadyReported) {
            return new BadRequestException({
              validationError: `Un des ordre du jour sélectionnés fait déjà partie d'une notice de restitution`,
            });
          }

          if (err instanceof JusticePresentationPlanAlreadyValidated) {
            return new BadRequestException({
              validationError: `Un des ordres du jour fait déjà partie d'une notice validée`,
            });
          }

          if (err instanceof JusticePresentationPlanChangedWhileValidated) {
            return new ConflictException({
              validationError: `La notice a changé pendant sa validation, veuillez la relire avant de la valider`,
            });
          }

          return err;
        }),
      ),
    );
  }
}
