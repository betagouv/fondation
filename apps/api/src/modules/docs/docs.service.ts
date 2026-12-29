import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Db } from '../framework/database';
import { MembresService } from '../membres';
import { TransparenceService } from '../session/transparence/infrastructure/transparence.service';
import { FormationEnum } from '../shared/formation.enum';
import { isPresidence } from '../shared/user-fonction-au-csm.enum';

import { NoticesDeRestitutionService } from './notice-de-restitution/notices-de-restitution.service';
import { OrdresDuJourService } from './ordre-du-jour/ordres-du-jour.service';
import { ProcesVerbauxService } from './proces-verbal/proces-verbaux.service';
import { SessionDocInvalidation } from './shared/domain/doc-invalidation';
import { FoundDocsMembresDto } from './shared/infrastructure/docs.dto';
import {
  DocsNominationFilesFinder,
  FoundOrdreDuJourNominationFiles,
} from './shared/infrastructure/finders/docs-nomination-files.finder';
import { LoggedDocumentsFinder } from './shared/infrastructure/finders/logged-documents.finder';
import {
  NominationFileLinkedDoc,
  NominationFilesLinkedDocsFinder,
} from './shared/infrastructure/finders/nomination-files-linked-docs.finder';
import { ReportedNominationFilesFinder } from './shared/infrastructure/finders/reported-nomination-files.finder';
import {
  FindJusticeContactsQuery,
  FoundJusticeContactsDto,
} from './shared/infrastructure/queries/find-justice-contacts.query';
import {
  FindSessionDocsQuery,
  FoundSessionDocsDto,
} from './shared/infrastructure/queries/find-session-docs.query';
import {
  DocGenerationSessionReadinessDto,
  IsSessionReadyForDocGenerationQuery,
} from './shared/infrastructure/queries/is-session-ready-for-doc-generation.query';
import {
  ListedSecretairesDeSeanceDto,
  ListSecretairesDeSeanceQuery,
} from './shared/infrastructure/queries/list-secretaires-de-seance.query';
import { InvalidateDocsUseCase } from './shared/infrastructure/use-cases/invalidate-docs.use-case';

@Injectable()
export class DocsService {
  constructor(
    // ordres-du-jour.service imports this file back: loaded from the sessions first, the class would still be undefined here
    @Inject(forwardRef(() => OrdresDuJourService))
    readonly ordresDuJour: OrdresDuJourService,
    readonly procesVerbaux: ProcesVerbauxService,
    readonly noticesDeRestitution: NoticesDeRestitutionService,

    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,
    private readonly loggedDocumentsFinder: LoggedDocumentsFinder,

    private readonly findJusticeContactsQuery: FindJusticeContactsQuery,
    private readonly findSessionDocsQuery: FindSessionDocsQuery,
    private readonly invalidateDocsUseCase: InvalidateDocsUseCase,
    private readonly isSessionReadyForDocGenerationQuery: IsSessionReadyForDocGenerationQuery,
    private readonly nominationFilesLinkedDocsFinder: NominationFilesLinkedDocsFinder,
    private readonly reportedNominationFilesFinder: ReportedNominationFilesFinder,
    private readonly listSecretairesDeSeanceQuery: ListSecretairesDeSeanceQuery,
    private readonly db: Db,

    private readonly membres: MembresService,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  findSessionDocs(query: { sessionId: string }): Promise<FoundSessionDocsDto> {
    return this.findSessionDocsQuery.handle(query);
  }

  isSessionReadyForDocGeneration(query: { sessionId: string }): Promise<DocGenerationSessionReadinessDto> {
    return this.isSessionReadyForDocGenerationQuery.handle(query);
  }

  listSecretairesDeSeance(): Promise<ListedSecretairesDeSeanceDto> {
    return this.listSecretairesDeSeanceQuery.handle();
  }

  searchJusticeContacts(query: { search: string }): Promise<FoundJusticeContactsDto> {
    return this.findJusticeContactsQuery.handle(query);
  }

  async createJusticeContact(command: {
    name: string;
    authorId: string;
  }): Promise<{ id: string; name: string }> {
    const result = await this.db.tx.justiceDepartmentContact.create({
      data: { name: command.name, authorId: command.authorId },
    });

    return { id: String(result.id), name: result.name };
  }

  async findDocsMembres(query: {
    formation: FormationEnum;
    includeIds?: readonly string[];
  }): Promise<FoundDocsMembresDto> {
    const items = await this.membres.internalFindMembresByFormation(query);
    return {
      items: items.map(({ fonctionAuCsm, role: _r, ...m }) => ({
        ...m,
        fonctionAuCsm: isPresidence(fonctionAuCsm) ? fonctionAuCsm : null,
      })),
    };
  }

  findDocsNominationFiles(query: { sessionId: string }): Promise<FoundOrdreDuJourNominationFiles> {
    return this.docsNominationFilesFinder.findForOrdreDuJour(query);
  }

  internalFindNominationFilesLinkedDocs(query: {
    nominationFileIds: Set<string>;
  }): Promise<Map<string, NominationFileLinkedDoc[]>> {
    return this.nominationFilesLinkedDocsFinder.find(query);
  }

  @Transactional(Propagation.Mandatory)
  internalInvalidateDocs(invalidations: readonly SessionDocInvalidation[]): Promise<void> {
    return this.invalidateDocsUseCase.handle(invalidations);
  }

  /**
   * a draft procès-verbal or ordre du jour prints the membre's new name, or titre de déport, at once; a validated one
   * keeps the one it was sent with. The notice de restitution still keeps the name it was given.
   */
  @Transactional(Propagation.Mandatory)
  internalFollowRenamedMembre(command: {
    change: 'NAME' | 'TITRE_DE_DEPORT';
    userId: string;
  }): Promise<void> {
    return this.invalidateDocsUseCase.handle([{ payload: command, type: 'MembreRenamed' }]);
  }

  internalFindReportedNominationFiles(query: { nominationFileIds: Set<string> }): Promise<Set<string>> {
    return this.reportedNominationFilesFinder.find({ fileIds: query.nominationFileIds });
  }

  /** @internal the session of each ordre du jour and procès-verbal found, by its id */
  internalFindDocumentSessions(query: {
    ordreDuJourIds: readonly string[];
    procesVerbalIds: readonly string[];
  }): Promise<Map<string, string>> {
    return this.loggedDocumentsFinder.sessions(query);
  }

  /** @internal the label of each document found, by its id */
  internalFindDocumentLabels(query: {
    noticeDeRestitutionIds: readonly string[];
    ordreDuJourIds: readonly string[];
    procesVerbalIds: readonly string[];
  }): Promise<Map<string, string>> {
    return this.loggedDocumentsFinder.labels(query);
  }
}
