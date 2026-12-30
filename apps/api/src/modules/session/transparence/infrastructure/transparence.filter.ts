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
  PropositionOutcomeRequiresComment,
  UnknownPropositionOutcome,
} from '../../../shared/proposition-outcome.enum';
import {
  CannotScheduleAuditionOnProposition,
  CantUpdatePropositions,
  MagistratExcludedMembreAffected,
  MembreMemoNotAllowed,
  NonFormationMembreDefinedAsRapporteur,
  NonFormationMembreDeporte,
  PosteAuditionCannotBeDismissed,
  PropositionsNotFound,
  MembreDeporteAffected,
  RapporteurDeporte,
  SessionTransparenceAffectationHasUnassignableRapporteurs,
  SessionTransparenceIsArchived,
  SessionTransparenceIsNotArchivable,
  SessionTransparenceIsNotDeletable,
  UnknownPropositions,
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
              propositionNumber: number,
              rapporteurs: readonly string[],
              singular: string,
              plural: string,
            ) =>
              rapporteurs.length > 1
                ? [`n°${propositionNumber} ${plural}: ${list.format(rapporteurs)}`]
                : rapporteurs.map((rapporteur) => `n°${propositionNumber} ${singular}: ${rapporteur}`);

            return new BadRequestException(
              {
                validationErrors: err.errors.flatMap((error) => [
                  ...describe(
                    error.propositionNumber,
                    error.unknownRapporteurs,
                    'rapporteur inconnu',
                    'rapporteurs inconnus',
                  ),
                  ...describe(
                    error.propositionNumber,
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

          if (err instanceof UnknownPropositions) {
            return new BadRequestException(
              {
                validationErrors: err.unknownPropositionNumbers.map(
                  (propositionNumber) => `dossier n°${propositionNumber} inconnu`,
                ),
              },
              { cause: err },
            );
          }

          if (err instanceof UnknownPropositionOutcome) {
            return new BadRequestException(
              { validationErrors: [`l'issue fournie n'existe pas`] },
              { cause: err },
            );
          }

          if (err instanceof PropositionOutcomeRequiresComment) {
            return new BadRequestException(
              {
                validationErrors: [`l'issue définie doit obligatoirement être accompagnée d'un commentaire`],
              },
              { cause: err },
            );
          }

          if (err instanceof PropositionsNotFound) return new NotFoundException(undefined, { cause: err });

          // a 409 like the observations and the synthèses: the proposition may have been figée after the page loaded
          if (err instanceof CantUpdatePropositions) {
            return new ConflictException(
              {
                validationErrors: [
                  err.propositionIds.size === 1
                    ? `Un dossier n'est plus modifiable`
                    : `${err.propositionIds.size} dossiers ne sont plus modifiables`,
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

          if (err instanceof CannotScheduleAuditionOnProposition) {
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

          if (err instanceof PosteAuditionCannotBeDismissed) {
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
