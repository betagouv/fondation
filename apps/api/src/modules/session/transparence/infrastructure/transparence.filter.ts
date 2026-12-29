import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  Logger,
  NestInterceptor,
  NotFoundException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';

import {
  NominationFileOutcomeRequiresComment,
  UnknownNominationFileOutcome,
} from '../../../shared/nomination-file-outcome.enum';
import {
  CannotScheduleAuditionOnNominationFile,
  CantUpdateNominationFiles,
  MagistratExcludedMembreAffected,
  MembreMemoNotAllowed,
  NominationFilesNotFound,
  NonFormationMembreDefinedAsRapporteur,
  NonFormationMembreDeporte,
  PositionAuditionCannotBeDismissed,
  MembreDeporteAffected,
  RapporteurDeporte,
  SessionTransparenceAffectationHasUnassignableRapporteurs,
  SessionTransparenceIsArchived,
  SessionTransparenceIsNotArchivable,
  SessionTransparenceIsNotDeletable,
  UnknownNominationFiles,
  UnrequestedAuditionCannotBeScheduled,
} from '../domain/session-transparence';

export class TransparenceExceptionFilter implements NestInterceptor {
  private readonly logger = new Logger(TransparenceExceptionFilter.name);
  intercept(_ctx: ExecutionContext, next: CallHandler<any>): Observable<any> {
    return next.handle().pipe(
      catchError((err) => {
        return throwError(() => {
          if (
            err instanceof NonFormationMembreDefinedAsRapporteur ||
            err instanceof NonFormationMembreDeporte
          ) {
            return new BadRequestException({ message: err.message }, { cause: err });
          }

          if (err instanceof SessionTransparenceAffectationHasUnassignableRapporteurs) {
            const list = new Intl.ListFormat('fr-FR', { type: 'conjunction' });
            const describe = (
              fileNumber: number,
              rapporteurs: readonly string[],
              singular: string,
              plural: string,
            ) =>
              rapporteurs.length > 1
                ? [`n°${fileNumber} ${plural}: ${list.format(rapporteurs)}`]
                : rapporteurs.map((rapporteur) => `n°${fileNumber} ${singular}: ${rapporteur}`);

            return new BadRequestException(
              {
                validationErrors: err.errors.flatMap((error) => [
                  ...describe(
                    error.fileNumber,
                    error.unknownRapporteurs,
                    'rapporteur inconnu',
                    'rapporteurs inconnus',
                  ),
                  ...describe(
                    error.fileNumber,
                    error.deactivatedRapporteurs,
                    'rapporteur désactivé',
                    'rapporteurs désactivés',
                  ),
                ]),
              },
              { cause: err },
            );
          }

          if (
            err instanceof RapporteurDeporte ||
            err instanceof MembreDeporteAffected ||
            err instanceof MagistratExcludedMembreAffected
          ) {
            return new BadRequestException({ validationErrors: [err.message] }, { cause: err });
          }

          if (err instanceof UnknownNominationFiles) {
            return new BadRequestException(
              {
                validationErrors: err.unknownFileNumbers.map(
                  (fileNumber) => `dossier n°${fileNumber} inconnu`,
                ),
              },
              { cause: err },
            );
          }

          if (err instanceof UnknownNominationFileOutcome) {
            return new BadRequestException(
              { validationErrors: [`l'issue fournie n'existe pas`] },
              { cause: err },
            );
          }

          if (err instanceof NominationFileOutcomeRequiresComment) {
            return new BadRequestException(
              {
                validationErrors: [`l'issue définie doit obligatoirement être accompagnée d'un commentaire`],
              },
              { cause: err },
            );
          }

          if (err instanceof NominationFilesNotFound) return new NotFoundException(undefined, { cause: err });

          // a 409 like the observations and the synthèses: the dossier may have been figé after the page loaded
          if (err instanceof CantUpdateNominationFiles) {
            return new ConflictException(
              {
                validationErrors: [
                  err.fileIds.size === 1
                    ? `Un dossier n'est plus modifiable`
                    : `${err.fileIds.size} dossiers ne sont plus modifiables`,
                ],
              },
              { cause: err },
            );
          }

          if (err instanceof SessionTransparenceIsNotDeletable) {
            return new BadRequestException({
              validationErrors: [
                `La session ne doit plus avoir d'affectation et plus de pièces jointes avant d'être supprimé`,
              ],
            });
          }

          if (err instanceof SessionTransparenceIsArchived) {
            return new ForbiddenException({
              validationErrors: [`la session est archivée et ne peut pas être modifiée`],
            });
          }

          if (err instanceof MembreMemoNotAllowed) {
            return new ForbiddenException({
              validationErrors: [`impossible de prendre des notes personnelles sur ce dossier`],
            });
          }

          if (err instanceof CannotScheduleAuditionOnNominationFile) {
            return new BadRequestException({
              validationErrors: [
                `impossible de programmer une audition sur un dossier avec une issue considérée comme étant définitive`,
              ],
            });
          }

          if (err instanceof UnrequestedAuditionCannotBeScheduled) {
            return new BadRequestException({
              validationErrors: [`impossible de programmer une audition qui n'est pas prévue`],
            });
          }

          if (err instanceof PositionAuditionCannotBeDismissed) {
            return new BadRequestException({
              validationErrors: [`impossible de retirer une audition imposée par le poste`],
            });
          }

          if (err instanceof SessionTransparenceIsNotArchivable) {
            return new BadRequestException({
              validationErrors: [`la session ne peut pas être archivée`],
            });
          }

          return err;
        });
      }),
    );
  }
}
