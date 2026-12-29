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
  APPEL_WITH_CANDIDATURES_KEPT,
  ChamberRequired,
  AppelAlreadyPublished,
  AppelHasCandidatures,
  DeadlineBeforePublication,
  DocumentDatesRequired,
  MissingTargetJuridiction,
  MissingTargetJuridictionType,
  MissingTargetPosition,
  OnlineAppelPostponed,
  PrecisionRepeated,
  ProfiledPostRepeated,
  PrecisionRequired,
  PublicationDatesChanged,
  PublicationRefused,
  PublishedAppelLocked,
  SignedDocumentLocked,
  SignedDocumentRequired,
  TargetPositionRepeated,
  UnknownProfiledPost,
  TYPE_KEPT,
  TypeLocked,
  UnprofilablePosition,
  UntargetableJuridiction,
  VALIDATED_DOCUMENT_KEEPS_APPEL,
  ValidatedDocumentLocked,
} from '../domain/appel-a-candidatures';
import {
  AttachmentNotFound,
  AttachmentNotPdf,
  appelACandidaturesAttachmentTypeOf,
  PublishedSignedDocumentKept,
  SignatureUnavailable,
  SignedDocumentChanged,
  SignedDocumentRefused,
} from '../domain/appel-a-candidatures-attachments';
import {
  AppelAlreadySigned,
  DocumentAlreadyGenerated,
  DocumentChangedWhileValidated,
  DocumentLocked,
  DocumentValidationRefused,
  MissingDocument,
  PastAppelDocument,
  PublishedDocumentKept,
  SignatoryRefused,
} from '../domain/appel-a-candidatures-document';

@Injectable()
export class AppelsACandidaturesFilter implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler<any>): Observable<any> {
    return next.handle().pipe(
      catchError((err) =>
        throwError(() => {
          if (err instanceof DeadlineBeforePublication)
            return new BadRequestException({
              validationError: 'La date limite ne peut pas précéder la date de publication',
            });
          if (err instanceof MissingTargetJuridiction)
            return new BadRequestException({ validationError: 'Choisissez au moins une juridiction cible' });
          if (err instanceof MissingTargetJuridictionType)
            return new BadRequestException({ validationError: 'Choisissez au moins un poste cible' });
          if (err instanceof UntargetableJuridiction)
            return new BadRequestException({
              validationError: "Une des juridictions choisies ne peut pas être la cible d'un appel",
            });
          if (err instanceof MissingTargetPosition)
            return new BadRequestException({ validationError: 'Choisissez au moins un poste cible' });
          if (err instanceof ChamberRequired)
            return new BadRequestException({
              validationError:
                "Un président de chambre n'a pas de chambre. Retirez-le puis ajoutez le président de sa chambre",
            });
          if (err instanceof TargetPositionRepeated)
            return new BadRequestException({
              validationError:
                "Un poste non profilé ne figure qu'une fois. L'appel compte un seul premier président et un seul président par chambre",
            });
          if (err instanceof UnprofilablePosition)
            return new BadRequestException({
              validationError: "Seuls les postes d'auditeur et de conseiller peuvent être profilés",
            });
          if (err instanceof AppelHasCandidatures)
            return new ConflictException({ validationError: APPEL_WITH_CANDIDATURES_KEPT });
          if (err instanceof PublishedAppelLocked)
            return new ConflictException({
              validationError: 'Seul un administrateur peut modifier ou supprimer un appel publié',
            });
          if (err instanceof TypeLocked) return new ConflictException({ validationError: TYPE_KEPT });
          if (err instanceof DocumentDatesRequired)
            return new BadRequestException({
              validationError:
                'Renseignez la date de publication et la date limite, qui figurent dans le document',
            });
          if (err instanceof ValidatedDocumentLocked)
            return new ConflictException({ validationError: VALIDATED_DOCUMENT_KEEPS_APPEL });
          if (err instanceof DocumentAlreadyGenerated)
            return new ConflictException({ validationError: 'Le document de cet appel est déjà généré' });
          if (err instanceof AppelAlreadySigned)
            return new ConflictException({
              validationError:
                'La version signée a déjà été ajoutée. Retirez-la avant de générer le document',
            });
          if (err instanceof PastAppelDocument)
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
          if (err instanceof UnknownProfiledPost)
            return new BadRequestException({
              validationError: "Ce poste profilé n'existe pas pour cette fonction : choisissez-en un autre",
            });
          if (err instanceof PrecisionRepeated)
            return new BadRequestException({
              validationError:
                'Deux postes profilés de la même fonction ont la même précision. Précisez ce qui les distingue',
            });
          if (err instanceof PrecisionRequired)
            return new BadRequestException({
              validationError: 'Renseignez la précision de chaque poste profilé, qui figure dans le document',
            });
          if (err instanceof SignatoryRefused)
            return new ConflictException({
              validationError:
                'Seul un appel de la Cour de cassation peut être signé par le président suppléant',
            });
          if (err instanceof SignedDocumentLocked)
            return new ConflictException({
              validationError:
                "Retirez la version signée avant de modifier une information qu'elle reprend, comme la date limite",
            });
          if (err instanceof SignatureUnavailable)
            return new ConflictException({ validationError: err.refusal });
          if (err instanceof SignedDocumentRefused)
            return new ConflictException({
              validationError: `Ajoutez un seul fichier pour la version signée`,
            });
          if (err instanceof SignedDocumentChanged)
            return new ConflictException({
              validationError:
                'La version signée a changé entre-temps. Vérifiez celle qui sera remplacée puis réessayez',
            });
          if (err instanceof PublishedSignedDocumentKept)
            return new ConflictException({
              validationError:
                "La version signée d'un appel publié ne peut pas être supprimée, seulement remplacée",
            });
          if (err instanceof AttachmentNotPdf)
            return new BadRequestException({
              validationError: `La pièce "${appelACandidaturesAttachmentTypeOf(err.type).label}" doit être un PDF`,
            });
          if (err instanceof OnlineAppelPostponed)
            return new ConflictException({
              validationError:
                "Cet appel est déjà en ligne sur le site du CSM. Sa date de publication ne peut pas dépasser aujourd'hui",
            });
          if (err instanceof AppelAlreadyPublished)
            return new ConflictException({ validationError: 'Cet appel est déjà publié' });
          if (err instanceof SignedDocumentRequired)
            return new ConflictException({
              validationError: `Ajoutez la version signée avant de publier l'appel`,
            });
          if (err instanceof PublicationRefused)
            return new ConflictException({ validationError: err.refusal });
          if (err instanceof PublicationDatesChanged)
            return new ConflictException({
              validationError:
                'Les dates de cet appel ont changé entre-temps. Vérifiez-les puis publiez à nouveau',
            });
          if (err instanceof MissingDocument || err instanceof AttachmentNotFound)
            return new NotFoundException();

          return err;
        }),
      ),
    );
  }
}
