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
  CALL_WITH_APPLICATIONS_KEPT,
  ChamberRequired,
  CallAlreadyPublished,
  CallHasApplications,
  DeadlineBeforePublication,
  DocumentDatesRequired,
  MissingTargetCourt,
  MissingTargetCourtType,
  MissingTargetPosition,
  OnlineCallPostponed,
  PrecisionRepeated,
  ProfiledPostExists,
  ProfiledPostRepeated,
  PrecisionRequired,
  PublicationDatesChanged,
  PublishedCallLocked,
  SignedDocumentLocked,
  SignedDocumentRequired,
  TargetPositionRepeated,
  UnknownProfiledPost,
  TYPE_KEPT,
  TypeLocked,
  UnprofilablePosition,
  UntargetableCourt,
  VALIDATED_DOCUMENT_KEEPS_CALL,
  ValidatedDocumentLocked,
} from '../domain/call-for-applications';
import {
  AttachmentNotFound,
  AttachmentNotPdf,
  callForApplicationsAttachmentTypeOf,
  PublishedSignedDocumentKept,
  SignedDocumentChanged,
  SignedDocumentRefused,
} from '../domain/call-for-applications-attachments';
import {
  DocumentAlreadyGenerated,
  DocumentChangedWhileValidated,
  DocumentLocked,
  DocumentValidationRefused,
  MissingDocument,
  PastCallDocument,
  PublishedDocumentKept,
  SignatoryRefused,
} from '../domain/call-for-applications-document';

const SIGNED_DOCUMENT_LABEL = callForApplicationsAttachmentTypeOf('SIGNED_DOCUMENT').label;

@Injectable()
export class CallsForApplicationsFilter implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler<any>): Observable<any> {
    return next.handle().pipe(
      catchError((err) =>
        throwError(() => {
          if (err instanceof DeadlineBeforePublication)
            return new BadRequestException({
              validationError: 'La date limite ne peut pas précéder la date de publication',
            });
          if (err instanceof MissingTargetCourt)
            return new BadRequestException({ validationError: 'Choisissez au moins une juridiction cible' });
          if (err instanceof MissingTargetCourtType)
            return new BadRequestException({ validationError: 'Choisissez au moins un poste cible' });
          if (err instanceof UntargetableCourt)
            return new BadRequestException({
              validationError: "Une des juridictions choisies ne peut pas être la cible d'un appel",
            });
          if (err instanceof MissingTargetPosition)
            return new BadRequestException({ validationError: 'Choisissez au moins un poste cible' });
          if (err instanceof ChamberRequired)
            return new BadRequestException({
              validationError:
                "Un président de chambre n'a pas de chambre : retirez-le puis ajoutez le président de sa chambre",
            });
          if (err instanceof TargetPositionRepeated)
            return new BadRequestException({
              validationError:
                "Un poste non profilé ne figure qu'une fois : un seul premier président et un seul président par chambre",
            });
          if (err instanceof UnprofilablePosition)
            return new BadRequestException({
              validationError: "Seuls les postes d'auditeur et de conseiller peuvent être profilés",
            });
          if (err instanceof CallHasApplications)
            return new ConflictException({ validationError: CALL_WITH_APPLICATIONS_KEPT });
          if (err instanceof PublishedCallLocked)
            return new ConflictException({
              validationError: 'Seul un administrateur peut modifier ou supprimer un appel publié',
            });
          if (err instanceof TypeLocked) return new ConflictException({ validationError: TYPE_KEPT });
          if (err instanceof DocumentDatesRequired)
            return new BadRequestException({
              validationError: 'Renseignez la date de publication et la date limite, que le document imprime',
            });
          if (err instanceof ValidatedDocumentLocked)
            return new ConflictException({ validationError: VALIDATED_DOCUMENT_KEEPS_CALL });
          if (err instanceof DocumentAlreadyGenerated)
            return new ConflictException({ validationError: 'Le document de cet appel est déjà généré' });
          if (err instanceof PastCallDocument)
            return new ConflictException({
              validationError:
                'La date limite de cet appel est passée. Son document ne peut plus être généré',
            });
          if (err instanceof DocumentLocked)
            return new ConflictException({
              validationError: 'Un document validé ne peut plus être supprimé',
            });
          if (err instanceof PublishedDocumentKept)
            return new ConflictException({
              validationError: "Le document d'un appel publié ne peut pas être supprimé",
            });
          if (err instanceof DocumentValidationRefused)
            return new ConflictException({
              validationError: 'Seuls le secrétaire général et son adjoint valident un document en brouillon',
            });
          if (err instanceof DocumentChangedWhileValidated)
            return new ConflictException({
              validationError:
                'Le document a changé pendant sa validation. Relisez-le puis validez-le de nouveau',
            });
          if (err instanceof ProfiledPostRepeated)
            return new BadRequestException({
              validationError:
                "Un même poste profilé figure deux fois : choisissez un autre poste pour l'une des lignes",
            });
          if (err instanceof ProfiledPostExists)
            return new BadRequestException({
              validationError:
                "Ce poste profilé existe déjà avec cette précision : choisissez-le dans les postes profilés du formulaire de l'appel",
            });
          if (err instanceof UnknownProfiledPost)
            return new BadRequestException({
              validationError: "Ce poste profilé n'existe pas pour cette fonction : choisissez-en un autre",
            });
          if (err instanceof PrecisionRepeated)
            return new BadRequestException({
              validationError:
                'Deux postes profilés de la même fonction ont la même précision : précisez ce qui les distingue',
            });
          if (err instanceof PrecisionRequired)
            return new BadRequestException({
              validationError: 'Renseignez la précision de chaque poste profilé, que le document imprime',
            });
          if (err instanceof SignatoryRefused)
            return new ConflictException({
              validationError:
                'Seul un appel de la Cour de cassation peut être signé par le président suppléant',
            });
          if (err instanceof SignedDocumentLocked)
            return new ConflictException({
              validationError:
                "Le document est signé. Retirez sa version signée avant de modifier ce qu'il imprime",
            });
          if (err instanceof SignedDocumentRefused)
            return new ConflictException({
              validationError: `La pièce "${SIGNED_DOCUMENT_LABEL}" se joint en un seul fichier à un appel qui a un document`,
            });
          if (err instanceof SignedDocumentChanged)
            return new ConflictException({
              validationError:
                'La version signée a changé entre-temps : vérifiez celle qui sera remplacée, puis validez à nouveau',
            });
          if (err instanceof PublishedSignedDocumentKept)
            return new ConflictException({
              validationError:
                'Le site du CSM publie la version signée de cet appel : remplacez-la par une nouvelle, elle ne peut pas être supprimée',
            });
          if (err instanceof AttachmentNotPdf)
            return new BadRequestException({
              validationError: `La pièce "${callForApplicationsAttachmentTypeOf(err.type).label}" doit être un PDF`,
            });
          if (err instanceof OnlineCallPostponed)
            return new ConflictException({
              validationError:
                "Cet appel est déjà en ligne sur le site du CSM : sa date de publication ne peut pas dépasser aujourd'hui",
            });
          if (err instanceof CallAlreadyPublished)
            return new ConflictException({ validationError: 'Cet appel est déjà publié' });
          if (err instanceof SignedDocumentRequired)
            return new ConflictException({
              validationError: `Joignez la pièce "${SIGNED_DOCUMENT_LABEL}" avant de publier l'appel`,
            });
          if (err instanceof PublicationDatesChanged)
            return new ConflictException({
              validationError:
                'Les dates de cet appel ont changé entre-temps : vérifiez-les puis publiez à nouveau',
            });
          if (err instanceof MissingDocument || err instanceof AttachmentNotFound)
            return new NotFoundException();

          return err;
        }),
      ),
    );
  }
}
