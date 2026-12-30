import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  NotFoundException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';

import {
  ProcesVerbalAlreadyValidated,
  ProcesVerbalDocumentNotStored,
  ProcesVerbalDraftChangedByTheApplication,
  ProcesVerbalPropositionNotHeld,
  ProcesVerbalWithoutValidatedVersion,
} from '../domain/proces-verbal';
import {
  InvalidMembreFonction,
  InvalidMembreFormation,
  InvalidMembreRole,
} from '../domain/proces-verbal-membre';
import { EmptyMembresList } from '../domain/proces-verbal-membre-list';
import { OrdreDuJourAlreadyInProcesVerbal } from '../domain/proces-verbal-ordre-du-jour';
import {
  InvalidPresidentDeSeanceFonction,
  InvalidPresidentDeSeanceFormation,
  InvalidPresidentDeSeanceRole,
} from '../domain/proces-verbal-president-de-seance';
import {
  InvalidSecretaireDeSeanceFonction,
  InvalidSecretaireDeSeanceRole,
} from '../domain/proces-verbal-secretaire-de-seance';
import { ProcesVerbalMeetingSessionEndingTimeBeforeStartingTime } from '../domain/proces-verbal-session-meeting';

@Injectable()
export class ProcesVerbauxFilter implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler<any>): Observable<any> | Promise<Observable<any>> {
    return next.handle().pipe(
      catchError((err) =>
        throwError(() => {
          if (
            err instanceof InvalidSecretaireDeSeanceFonction ||
            err instanceof InvalidSecretaireDeSeanceRole
          ) {
            return new BadRequestException({
              validationError: `Le secrétaire général sélectionné n'existe pas`,
            });
          }

          if (
            err instanceof InvalidPresidentDeSeanceRole ||
            err instanceof InvalidPresidentDeSeanceFormation ||
            err instanceof InvalidPresidentDeSeanceFonction
          ) {
            return new BadRequestException({
              validationError: `L'utilisateur sélectionné ne peut pas être président de séance`,
            });
          }

          if (err instanceof ProcesVerbalMeetingSessionEndingTimeBeforeStartingTime) {
            return new BadRequestException({
              validationError: `L'heure de fin de séance, doit être après l'heure de début de séance`,
            });
          }

          if (err instanceof ProcesVerbalDocumentNotStored) {
            return new BadRequestException({
              validationError: `Le document n'a pas pu être enregistré, le PV n'est donc pas validé`,
            });
          }

          if (err instanceof ProcesVerbalAlreadyValidated) {
            return new ConflictException({ validationError: `Le PV est déjà validé` });
          }

          if (err instanceof ProcesVerbalDraftChangedByTheApplication) {
            return new ConflictException({
              validationError: `L'application a modifié ce brouillon entre-temps : il n'est plus possible de revenir à la version validée`,
            });
          }

          if (err instanceof ProcesVerbalWithoutValidatedVersion) {
            return new ConflictException({
              validationError: `Ce document n'a jamais été validé : il n'y a pas de version à laquelle revenir`,
            });
          }

          if (err instanceof OrdreDuJourAlreadyInProcesVerbal) {
            return new BadRequestException({
              validationError: `L'ordre du jour fait déjà partie d'un procès-verbal`,
            });
          }

          if (
            err instanceof InvalidMembreFormation ||
            err instanceof InvalidMembreRole ||
            err instanceof InvalidMembreFonction
          ) {
            return new BadRequestException({
              validationError: `Certains utilisateurs désignés ne peuvent pas participer à la séance de restitution`,
            });
          }

          if (err instanceof ProcesVerbalPropositionNotHeld) return new NotFoundException();

          if (err instanceof EmptyMembresList) {
            return new BadRequestException({
              validationError: `Au moins un membre doit être présent`,
            });
          }

          return err;
        }),
      ),
    );
  }
}
