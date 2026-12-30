/* oxlint-disable */
// this file is auto-generated
//
// Licensed under the Apache License, Version 2.0
//

import { client } from './client.ts';
import { type Client, type ClientMeta, formDataBodySerializer, type Options as Options2, type RequestResult, type TDataShape, urlSearchParamsBodySerializer } from './client/index.ts';
import type { AddAppelACandidaturesAttachmentsData, AddAppelACandidaturesAttachmentsResponses, AddMagistratPhoneNumberData, AddMagistratPhoneNumberResponses, AffectRapporteursData, AffectRapporteursResponses, AnswerSurveyData, AnswerSurveyResponses, ArchiveSessionData, ArchiveSessionResponses, AttachFilesData, AttachFilesResponses, AttachMembreCommentScreenshotsData, AttachMembreCommentScreenshotsResponses, AttachScreenshotsData, AttachScreenshotsResponses, AttachSyntheseFilesData, AttachSyntheseFilesResponses, AttachUnrecognisedMagistratEmailData, AttachUnrecognisedMagistratEmailResponses, AuthenticateApiClientData, AuthenticateApiClientErrors, AuthenticateApiClientResponses, AutoAffectationData, AutoAffectationResponses, CallbackData, CallbackResponses, CancelRestitutionData, CancelRestitutionResponses, ChangeAppelACandidaturesDocumentRecipientsData, ChangeAppelACandidaturesDocumentRecipientsResponses, ChangeFeedbackStatusData, ChangeFeedbackStatusResponses, ChangePasswordData, ChangePasswordResponses, CountNominationFilesByStatusData, CountNominationFilesByStatusResponses, CountSessionAuditionsData, CountSessionAuditionsResponses, CountSessionObservationsData, CountSessionObservationsResponses, CountUnaffectedNominationFilesData, CountUnaffectedNominationFilesResponses, CountUsersNewSessionsData, CountUsersNewSessionsResponses, CreateApiClientData, CreateApiClientResponses, CreateAppelACandidaturesData, CreateAppelACandidaturesResponses, CreateNominationFileAttachmentUrlData, CreateNominationFileAttachmentUrlResponses, CreateNominationSessionAttachmentUrlData, CreateNominationSessionAttachmentUrlResponses, CreateNoticeDeRestitutionData, CreateNoticeDeRestitutionResponses, CreateObservationData, CreateObservationResponses, CreateObservationsData, CreateObservationsResponses, CreateOrdreDuJourData, CreateOrdreDuJourResponses, CreateProcesVerbalData, CreateProcesVerbalResponses, CreateRepresentantDsjData, CreateRepresentantDsjResponses, CreateSessionFromLodamData, CreateSessionFromLodamResponses, CreateSyntheseData, CreateSyntheseResponses, CreateUserData, CreateUserResponses, DeactivateData, DeactivateResponses, DeclarePosteVacancyData, DeclarePosteVacancyResponses, DefineNominationFileOutcomeData, DefineNominationFileOutcomeResponses, DefineNominationFilesOutcomeData, DefineNominationFilesOutcomeResponses, DeleteAppelACandidaturesData, DeleteAppelACandidaturesDocumentData, DeleteAppelACandidaturesDocumentResponses, DeleteAppelACandidaturesResponses, DeleteMagistratPhoneNumberData, DeleteMagistratPhoneNumberResponses, DeleteNominationSessionData, DeleteNominationSessionResponses, DeleteNoticeDeRestitutionData, DeleteNoticeDeRestitutionResponses, DeleteObservationData, DeleteObservationResponses, DeleteOrdreDuJourData, DeleteOrdreDuJourResponses, DeleteProcesVerbalData, DeleteProcesVerbalPropositionNoteData, DeleteProcesVerbalPropositionNoteResponses, DeleteProcesVerbalResponses, DemoteFromAdminData, DemoteFromAdminResponses, DetachAttachmentData, DetachAttachmentResponses, DetachMagistratEmailData, DetachMagistratEmailResponses, DetachSyntheseFilesData, DetachSyntheseFilesResponses, DetailAffectationHistoryData, DetailAffectationHistoryResponses, DetailHelpPageData, DetailHelpPageResponses, DetailLastSessionAuditionsPublicationData, DetailLastSessionAuditionsPublicationResponses, DetailMagistratData, DetailMagistratResponses, DetailNominationFileAuditionHistoryData, DetailNominationFileAuditionHistoryResponses, DetailNominationFileData, DetailNominationFileResponses, DetailRapportData, DetailRapportResponses, DetailReaderHelpPageData, DetailReaderHelpPageResponses, DetailSessionCommentData, DetailSessionCommentResponses, DetailsJobData, DetailsJobResponses, DetailsMembreData, DetailsMembreResponses, DetailsNominationSessionData, DetailsNominationSessionResponses, DetailsNoticeDeRestitutionMetadataData, DetailsNoticeDeRestitutionMetadataResponses, DetailsNoticeDeRestitutionPdfDocumentData, DetailsNoticeDeRestitutionPdfDocumentResponses, DetailsOrdreDuJourDocumentBlocksData, DetailsOrdreDuJourDocumentBlocksResponses, DetailsOrdreDuJourMetadataData, DetailsOrdreDuJourMetadataResponses, DetailsOrdreDuJourPropositionsData, DetailsOrdreDuJourPropositionsResponses, DetailsProcesVerbalData, DetailsProcesVerbalDocumentData, DetailsProcesVerbalDocumentResponses, DetailsProcesVerbalResponses, DetailsSessionOrdreDuJourData, DetailsSessionOrdreDuJourResponses, DetailsSessionProcesVerbalData, DetailsSessionProcesVerbalResponses, DetailsUserData, DetailsUserResponses, DetailSyntheseData, DetailSyntheseResponses, DiscardOrdreDuJourDraftData, DiscardOrdreDuJourDraftResponses, DiscardProcesVerbalDraftData, DiscardProcesVerbalDraftResponses, DismissUnrecognisedMagistratEmailData, DismissUnrecognisedMagistratEmailResponses, EditOrdreDuJourPropositionBlockData, EditOrdreDuJourPropositionBlockResponses, EditProcesVerbalConclusionData, EditProcesVerbalConclusionResponses, EditProcesVerbalIntroData, EditProcesVerbalIntroResponses, EditProcesVerbalPropositionNoteData, EditProcesVerbalPropositionNoteResponses, EditProcesVerbalSectionIntroData, EditProcesVerbalSectionIntroResponses, EditProcesVerbalSectionTitleData, EditProcesVerbalSectionTitleResponses, EndApiClientSecretRotationData, EndApiClientSecretRotationResponses, ExcludeJuridictionsData, ExcludeJuridictionsResponses, ExcludeMagistratsData, ExcludeMagistratsResponses, FindAppelACandidaturesData, FindAppelACandidaturesDocumentData, FindAppelACandidaturesDocumentHtmlData, FindAppelACandidaturesDocumentHtmlResponses, FindAppelACandidaturesDocumentResponses, FindAppelACandidaturesFormData, FindAppelACandidaturesFormResponses, FindAppelACandidaturesResponses, FindCandidatureAttachmentData, FindCandidatureAttachmentResponses, FindCandidatureData, FindCandidatureResponses, FindDocsMembresData, FindDocsMembresResponses, FindJuridictionCommentData, FindJuridictionCommentResponses, FindMagistratStatusData, FindMagistratStatusErrors, FindMagistratStatusResponses, FindNewsScreenshotData, FindNewsScreenshotResponses, FindOrdreDuJourPropositionsData, FindOrdreDuJourPropositionsResponses, FindPosteCommentData, FindPosteCommentResponses, FindPosteVacancyData, FindPosteVacancyResponses, FindPriorFollowUpsData, FindPriorFollowUpsResponses, FindPublishedCallForApplicationsDocumentData, FindPublishedCallForApplicationsDocumentErrors, FindPublishedCallForApplicationsDocumentResponses, FindSessionDocsData, FindSessionDocsResponses, FindSurveyData, FindSurveyResponses, FollowUpOnObservationData, FollowUpOnObservationResponses, FollowUpOnObservationsData, FollowUpOnObservationsResponses, GenerateAppelACandidaturesDocumentData, GenerateAppelACandidaturesDocumentResponses, GenerateAttachmentPublicUrlData, GenerateAttachmentPublicUrlResponses, GenerateNoticeDeRestitutionHtmlData, GenerateNoticeDeRestitutionHtmlResponses, GenerateOrdreDuJourHtmlData, GenerateOrdreDuJourHtmlResponses, GenerateOrdreDuJourPdfData, GenerateOrdreDuJourPdfResponses, GenerateProcesVerbalHtmlData, GenerateProcesVerbalHtmlResponses, GenerateProcesVerbalPdfData, GenerateProcesVerbalPdfResponses, GetAttachmentUrlData, GetAttachmentUrlResponses, GetFileByFileUrlData, GetFileByFileUrlResponses, GetLolfiMagistratUrlData, GetLolfiMagistratUrlResponses, GetObservationDetailsData, GetObservationDetailsResponses, GetObservationFileUrlData, GetObservationFileUrlResponses, HideNominationFileAlertData, HideNominationFileAlertResponses, IdentifyMagistratData, IdentifyMagistratErrors, IdentifyMagistratResponses, ImpersonateData, ImpersonateResponses, IncludeFilesInContentData, IncludeFilesInContentResponses, IncludeFilesInHelpPageContentData, IncludeFilesInHelpPageContentResponses, IngestLolfiArchiveData, IngestLolfiArchiveResponses, IntrospectSessionData, IntrospectSessionResponses, IsSessionReadyForDocGenerationData, IsSessionReadyForDocGenerationResponses, ListActionLogFiltersData, ListActionLogFiltersResponses, ListActionLogsData, ListActionLogsResponses, ListApiClientChangesData, ListApiClientChangesResponses, ListApiClientsData, ListApiClientsResponses, ListAppelACandidaturesAttachmentsData, ListAppelACandidaturesAttachmentsResponses, ListAppelACandidaturesPostesData, ListAppelACandidaturesPostesResponses, ListAppelsACandidaturesData, ListAppelsACandidaturesResponses, ListArchivedSessionsData, ListArchivedSessionsResponses, ListCandidaturesAsExcelData, ListCandidaturesAsExcelResponses, ListCandidaturesData, ListCandidaturesResponses, ListCourDAppelFirstPresidentsData, ListCourDAppelFirstPresidentsResponses, ListCourDeCassationHoldersData, ListCourDeCassationHoldersResponses, ListCurrentlyAffectedRapporteursData, ListCurrentlyAffectedRapporteursResponses, ListFeedbacksData, ListFeedbacksResponses, ListFollowedUpObservationsAsExcelData, ListFollowedUpObservationsAsExcelResponses, ListFollowedUpObservationsData, ListFollowedUpObservationSessionYearsData, ListFollowedUpObservationSessionYearsResponses, ListFollowedUpObservationsResponses, ListFonctionAuCsmHoldersData, ListFonctionAuCsmHoldersResponses, ListJobsData, ListJobsResponses, ListMagistratEmailsData, ListMagistratEmailsResponses, ListMagistratNominationFilesData, ListMagistratNominationFilesResponses, ListMagistratObservationsData, ListMagistratObservationsResponses, ListMagistratPhoneNumbersData, ListMagistratPhoneNumbersResponses, ListMembresData, ListMembreSessionRapportsData, ListMembreSessionRapportsResponses, ListMembreSessionsData, ListMembreSessionsResponses, ListMembresResponses, ListMissingEvaluationsAsExcelData, ListMissingEvaluationsAsExcelResponses, ListNewsEditionsData, ListNewsEditionsResponses, ListNominationFileAttachmentsData, ListNominationFileAttachmentsResponses, ListNominationFilesAsExcelData, ListNominationFilesAsExcelResponses, ListNominationFilesData, ListNominationFilesResponses, ListNominationSessionAttachmentsData, ListNominationSessionAttachmentsResponses, ListNoticeDeRestitutionOrdresDuJourData, ListNoticeDeRestitutionOrdresDuJourResponses, ListNoticesDeRestitutionARestituerData, ListNoticesDeRestitutionARestituerResponses, ListNoticesDeRestitutionRestitueData, ListNoticesDeRestitutionRestitueResponses, ListObservationsAttachmentsData, ListObservationsAttachmentsResponses, ListObservationsData, ListObservationsResponses, ListObservedNominationFilesData, ListObservedNominationFilesResponses, ListOpenIdProvidersData, ListOpenIdProvidersResponses, ListOrdresDuJourForNewProcesVerbalData, ListOrdresDuJourForNewProcesVerbalResponses, ListPublishedCallsForApplicationsData, ListPublishedCallsForApplicationsErrors, ListPublishedCallsForApplicationsResponses, ListRolesData, ListRolesResponses, ListSecretairesDeSeanceData, ListSecretairesDeSeanceResponses, ListSessionAuditionsAsExcelData, ListSessionAuditionsAsExcelResponses, ListSessionAuditionsData, ListSessionAuditionsResponses, ListSessionObservationsData, ListSessionObservationsResponses, ListSessionsOfTypeGardeDesSceauxData, ListSessionsOfTypeGardeDesSceauxResponses, ListSurveysAsExcelData, ListSurveysAsExcelResponses, ListSyntheseReadersData, ListSyntheseReadersResponses, ListTribunalJudiciairePresidentsData, ListTribunalJudiciairePresidentsResponses, ListUnrecognisedMagistratEmailsData, ListUnrecognisedMagistratEmailsResponses, ListUsersData, ListUsersResponses, ListVivierOfCourDeCassationAsExcelData, ListVivierOfCourDeCassationAsExcelResponses, ListVivierOfCourDeCassationData, ListVivierOfCourDeCassationResponses, ListVivierOfJuridictionAsExcelData, ListVivierOfJuridictionAsExcelResponses, ListVivierOfJuridictionData, ListVivierOfJuridictionResponses, LoginData, LoginResponses, LogoutData, LogoutResponses, MarkTechnicalAccountData, MarkTechnicalAccountResponses, OpenAppelACandidaturesAttachmentData, OpenAppelACandidaturesAttachmentResponses, OpenPosteVacancyAttachmentData, OpenPosteVacancyAttachmentResponses, PrepareOpenIdRequestData, PrepareOpenIdRequestResponses, PromoteToAdminData, PromoteToAdminResponses, PublishAppelACandidaturesData, PublishAppelACandidaturesResponses, PublishNominationSessionAffectationsVersionData, PublishNominationSessionAffectationsVersionResponses, PublishSessionAuditionsData, PublishSessionAuditionsResponses, ReactivateData, ReactivateResponses, ReadNewsData, ReadNewsResponses, RemoveAppelACandidaturesAttachmentData, RemoveAppelACandidaturesAttachmentResponses, RemoveAppelACandidaturesSignedDocumentData, RemoveAppelACandidaturesSignedDocumentResponses, RemoveNominationFileAttachmentData, RemoveNominationFileAttachmentResponses, RemovePosteVacancyAttachmentData, RemovePosteVacancyAttachmentResponses, RemoveSessionAttachmentData, RemoveSessionAttachmentResponses, RenameAppelACandidaturesAttachmentData, RenameAppelACandidaturesAttachmentResponses, RenameNominationFileAttachmentData, RenameNominationFileAttachmentResponses, RenameObservationFileData, RenameObservationFileResponses, RenamePosteVacancyAttachmentData, RenamePosteVacancyAttachmentResponses, RenameSessionAttachmentData, RenameSessionAttachmentResponses, RenameSyntheseAttachmentData, RenameSyntheseAttachmentResponses, ResetAppelACandidaturesDocumentTextData, ResetAppelACandidaturesDocumentTextResponses, ResetNoticeDeRestitutionDocumentData, ResetNoticeDeRestitutionDocumentResponses, ResetOrdreDuJourPropositionBlockData, ResetOrdreDuJourPropositionBlockResponses, ResetProcesVerbalConclusionData, ResetProcesVerbalConclusionResponses, ResetProcesVerbalIntroData, ResetProcesVerbalIntroResponses, ResetProcesVerbalPropositionData, ResetProcesVerbalPropositionNoteData, ResetProcesVerbalPropositionNoteResponses, ResetProcesVerbalPropositionResponses, ResetProcesVerbalSectionIntroData, ResetProcesVerbalSectionIntroResponses, ResetProcesVerbalSectionTitleData, ResetProcesVerbalSectionTitleResponses, RestituerNoticeDeRestitutionData, RestituerNoticeDeRestitutionResponses, RestorePosteProfileData, RestorePosteProfileResponses, RevokeApiClientData, RevokeApiClientResponses, RotateApiClientSecretData, RotateApiClientSecretResponses, ScheduleObservantAuditionData, ScheduleObservantAuditionResponses, SearchData, SearchMagistratsData, SearchMagistratsResponses, SearchNominationFileMembresRapportData, SearchNominationFileMembresRapportResponses, SearchRepresentantDsjData, SearchRepresentantDsjResponses, SearchResponses, SendApplicationData, SendApplicationErrors, SendApplicationResponses, SendAttachmentData, SendAttachmentErrors, SendAttachmentResponses, SendFeedbackData, SendFeedbackResponses, UnmarkTechnicalAccountData, UnmarkTechnicalAccountResponses, UpdateApiClientData, UpdateApiClientResponses, UpdateAppelACandidaturesData, UpdateAppelACandidaturesDocumentData, UpdateAppelACandidaturesDocumentResponses, UpdateAppelACandidaturesDocumentTextData, UpdateAppelACandidaturesDocumentTextResponses, UpdateAppelACandidaturesResponses, UpdateEmailData, UpdateEmailResponses, UpdateMagistratPhoneNumberData, UpdateMagistratPhoneNumberResponses, UpdateMembresDeportesData, UpdateMembresDeportesResponses, UpdateNameData, UpdateNameResponses, UpdateNominationFileAuditionDateData, UpdateNominationFileAuditionDateResponses, UpdateNominationFileAuditionRequestData, UpdateNominationFileAuditionRequestResponses, UpdateNominationFileCommentData, UpdateNominationFileCommentResponses, UpdateNominationFileMissingEvaluationCommentData, UpdateNominationFileMissingEvaluationCommentResponses, UpdateNominationFileMissingEvaluationData, UpdateNominationFileMissingEvaluationResponses, UpdateNominationFilesMembresDeportesData, UpdateNominationFilesMembresDeportesResponses, UpdateNominationFilesPrioritiesData, UpdateNominationFilesPrioritiesResponses, UpdateNominationSessionData, UpdateNominationSessionResponses, UpdateNoticeDeRestitutionData, UpdateNoticeDeRestitutionHtmlData, UpdateNoticeDeRestitutionHtmlResponses, UpdateNoticeDeRestitutionResponses, UpdateObservationBlockTrackingData, UpdateObservationBlockTrackingResponses, UpdateObservationData, UpdateObservationResponses, UpdateOrdreDuJourMetadataData, UpdateOrdreDuJourMetadataResponses, UpdateOrdreDuJourPropositionsData, UpdateOrdreDuJourPropositionsResponses, UpdatePasswordData, UpdatePasswordResponses, UpdateProcesVerbalData, UpdateProcesVerbalResponses, UpdateRapportData, UpdateRapportResponses, UpdateRapportRuleValidationData, UpdateRapportRuleValidationResponses, UpdateRoleData, UpdateRoleResponses, UpdateSessionObserversData, UpdateSessionObserversResponses, UpdateSyntheseReadersListData, UpdateSyntheseReadersListResponses, UpdateTitre2Data, UpdateTitre2Responses, UpdateTitreData, UpdateTitreDeDeport2Data, UpdateTitreDeDeport2Responses, UpdateTitreDeDeportData, UpdateTitreDeDeportResponses, UpdateTitreResponses, UploadNominationFileAttachmentsData, UploadNominationFileAttachmentsResponses, UploadSessionAttachmentsData, UploadSessionAttachmentsResponses, ValidateAppelACandidaturesDocumentData, ValidateAppelACandidaturesDocumentResponses, ValidateNoticeDeRestitutionData, ValidateNoticeDeRestitutionResponses, ValidateOrdreDuJourData, ValidateOrdreDuJourResponses, ValidateProcesVerbalData, ValidateProcesVerbalResponses, ValidateSessionData, ValidateSessionResponses, WithdrawPosteProfileData, WithdrawPosteProfileResponses, WithdrawPosteVacancyData, WithdrawPosteVacancyResponses, WriteHelpPageContentData, WriteHelpPageContentResponses, WriteJuridictionCommentData, WriteJuridictionCommentResponses, WriteMembreCommentData, WriteMembreCommentResponses, WriteNominationFileMembreMemoData, WriteNominationFileMembreMemoResponses, WritePosteCommentData, WritePosteCommentResponses, WriteSessionCommentData, WriteSessionCommentResponses, WriteSyntheseData, WriteSyntheseResponses } from './types.ts';

export type Options<TData extends TDataShape = TDataShape, ThrowOnError extends boolean = boolean, TResponse = unknown> = Options2<TData, ThrowOnError, TResponse> & {
    /**
     * You can provide a client instance returned by `createClient()` instead of
     * individual options. This might be also useful if you want to implement a
     * custom client.
     */
    client?: Client;
    /**
     * You can pass arbitrary values through the `meta` object. This can be
     * used to access values that aren't defined as part of the SDK function.
     */
    meta?: keyof ClientMeta extends never ? Record<string, unknown> : ClientMeta;
};

export class files {
    public static getFileByFileUrl<ThrowOnError extends boolean = false>(options: Options<GetFileByFileUrlData, ThrowOnError>): RequestResult<GetFileByFileUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GetFileByFileUrlResponses, unknown, ThrowOnError>({ url: '/api/files/v1/{fileUrlId}', ...options });
    }
}

export class auth {
    public static login<ThrowOnError extends boolean = false>(options?: Options<LoginData, ThrowOnError>): RequestResult<LoginResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).post<LoginResponses, unknown, ThrowOnError>({
            security: [{ scheme: 'basic', type: 'http' }],
            url: '/api/auth/v2/login',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options?.headers
            }
        });
    }
    
    public static introspectSession<ThrowOnError extends boolean = false>(options?: Options<IntrospectSessionData, ThrowOnError>): RequestResult<IntrospectSessionResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<IntrospectSessionResponses, unknown, ThrowOnError>({ url: '/api/auth/v2/introspect', ...options });
    }
    
    public static changePassword<ThrowOnError extends boolean = false>(options: Options<ChangePasswordData, ThrowOnError>): RequestResult<ChangePasswordResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ChangePasswordResponses, unknown, ThrowOnError>({
            url: '/api/auth/v2/password',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static logout<ThrowOnError extends boolean = false>(options?: Options<LogoutData, ThrowOnError>): RequestResult<LogoutResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).post<LogoutResponses, unknown, ThrowOnError>({ url: '/api/auth/v2/logout', ...options });
    }
    
    public static impersonate<ThrowOnError extends boolean = false>(options: Options<ImpersonateData, ThrowOnError>): RequestResult<ImpersonateResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ImpersonateResponses, unknown, ThrowOnError>({ url: '/api/auth/v2/users/{userId}/impersonations', ...options });
    }
    
    public static listOpenIdProviders<ThrowOnError extends boolean = false>(options?: Options<ListOpenIdProvidersData, ThrowOnError>): RequestResult<ListOpenIdProvidersResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListOpenIdProvidersResponses, unknown, ThrowOnError>({ url: '/api/auth/v2/openid/providers', ...options });
    }
    
    public static prepareOpenIdRequest<ThrowOnError extends boolean = false>(options: Options<PrepareOpenIdRequestData, ThrowOnError>): RequestResult<PrepareOpenIdRequestResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<PrepareOpenIdRequestResponses, unknown, ThrowOnError>({ url: '/api/auth/v2/openid/{provider}/requests', ...options });
    }
    
    public static callback<ThrowOnError extends boolean = false>(options: Options<CallbackData, ThrowOnError>): RequestResult<CallbackResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CallbackResponses, unknown, ThrowOnError>({ url: '/api/auth/v2/openid/{provider}/callback', ...options });
    }
}

export class news {
    public static listNewsEditions<ThrowOnError extends boolean = false>(options?: Options<ListNewsEditionsData, ThrowOnError>): RequestResult<ListNewsEditionsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListNewsEditionsResponses, unknown, ThrowOnError>({ url: '/api/news/v1', ...options });
    }
    
    public static findNewsScreenshot<ThrowOnError extends boolean = false>(options: Options<FindNewsScreenshotData, ThrowOnError>): RequestResult<FindNewsScreenshotResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindNewsScreenshotResponses, unknown, ThrowOnError>({ url: '/api/news/v1/{newsId}/screenshot', ...options });
    }
    
    public static readNews<ThrowOnError extends boolean = false>(options?: Options<ReadNewsData, ThrowOnError>): RequestResult<ReadNewsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).put<ReadNewsResponses, unknown, ThrowOnError>({ url: '/api/news/v1/read', ...options });
    }
}

export class apiClients {
    public static authenticateApiClient<ThrowOnError extends boolean = false>(options: Options<AuthenticateApiClientData, ThrowOnError>): RequestResult<AuthenticateApiClientResponses, AuthenticateApiClientErrors, ThrowOnError> {
        return (options.client ?? client).post<AuthenticateApiClientResponses, AuthenticateApiClientErrors, ThrowOnError>({
            ...urlSearchParamsBodySerializer,
            url: '/api/public/v1/auth',
            ...options,
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                ...options.headers
            }
        });
    }
    
    public static listApiClients<ThrowOnError extends boolean = false>(options?: Options<ListApiClientsData, ThrowOnError>): RequestResult<ListApiClientsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListApiClientsResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/api-clients', ...options });
    }
    
    public static createApiClient<ThrowOnError extends boolean = false>(options: Options<CreateApiClientData, ThrowOnError>): RequestResult<CreateApiClientResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateApiClientResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/api-clients',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listApiClientChanges<ThrowOnError extends boolean = false>(options: Options<ListApiClientChangesData, ThrowOnError>): RequestResult<ListApiClientChangesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListApiClientChangesResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/api-clients/{clientId}/changes', ...options });
    }
    
    public static updateApiClient<ThrowOnError extends boolean = false>(options: Options<UpdateApiClientData, ThrowOnError>): RequestResult<UpdateApiClientResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateApiClientResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/api-clients/{clientId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static endApiClientSecretRotation<ThrowOnError extends boolean = false>(options: Options<EndApiClientSecretRotationData, ThrowOnError>): RequestResult<EndApiClientSecretRotationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<EndApiClientSecretRotationResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/api-clients/{clientId}/secret-rotation', ...options });
    }
    
    public static rotateApiClientSecret<ThrowOnError extends boolean = false>(options: Options<RotateApiClientSecretData, ThrowOnError>): RequestResult<RotateApiClientSecretResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<RotateApiClientSecretResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/api-clients/{clientId}/secret-rotation',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static revokeApiClient<ThrowOnError extends boolean = false>(options: Options<RevokeApiClientData, ThrowOnError>): RequestResult<RevokeApiClientResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<RevokeApiClientResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/api-clients/{clientId}/revocation', ...options });
    }
}

export class membres {
    public static listMembreSessionRapports<ThrowOnError extends boolean = false>(options: Options<ListMembreSessionRapportsData, ThrowOnError>): RequestResult<ListMembreSessionRapportsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMembreSessionRapportsResponses, unknown, ThrowOnError>({ url: '/api/membres/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/rapports', ...options });
    }
    
    public static searchNominationFileMembresRapport<ThrowOnError extends boolean = false>(options: Options<SearchNominationFileMembresRapportData, ThrowOnError>): RequestResult<SearchNominationFileMembresRapportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<SearchNominationFileMembresRapportResponses, unknown, ThrowOnError>({ url: '/api/membres/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/files/{nominationFileId}/rapports', ...options });
    }
    
    public static listMembreSessions<ThrowOnError extends boolean = false>(options: Options<ListMembreSessionsData, ThrowOnError>): RequestResult<ListMembreSessionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMembreSessionsResponses, unknown, ThrowOnError>({ url: '/api/membres/v1/{userId}/sessions/transparence/garde-des-sceaux', ...options });
    }
    
    public static writeNominationFileMembreMemo<ThrowOnError extends boolean = false>(options: Options<WriteNominationFileMembreMemoData, ThrowOnError>): RequestResult<WriteNominationFileMembreMemoResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteNominationFileMembreMemoResponses, unknown, ThrowOnError>({
            url: '/api/membres/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/files/{nominationFileId}/memo',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listMembres<ThrowOnError extends boolean = false>(options?: Options<ListMembresData, ThrowOnError>): RequestResult<ListMembresResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListMembresResponses, unknown, ThrowOnError>({ url: '/api/membres/v1', ...options });
    }
    
    public static detailsMembre<ThrowOnError extends boolean = false>(options: Options<DetailsMembreData, ThrowOnError>): RequestResult<DetailsMembreResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsMembreResponses, unknown, ThrowOnError>({ url: '/api/membres/v1/{userId}', ...options });
    }
    
    public static excludeJuridictions<ThrowOnError extends boolean = false>(options: Options<ExcludeJuridictionsData, ThrowOnError>): RequestResult<ExcludeJuridictionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ExcludeJuridictionsResponses, unknown, ThrowOnError>({
            url: '/api/membres/v1/{userId}/excluded-juridictions',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static excludeMagistrats<ThrowOnError extends boolean = false>(options: Options<ExcludeMagistratsData, ThrowOnError>): RequestResult<ExcludeMagistratsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ExcludeMagistratsResponses, unknown, ThrowOnError>({
            url: '/api/membres/v1/{userId}/excluded-magistrats',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateTitre<ThrowOnError extends boolean = false>(options: Options<UpdateTitreData, ThrowOnError>): RequestResult<UpdateTitreResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateTitreResponses, unknown, ThrowOnError>({
            url: '/api/membres/v1/{userId}/titre',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateTitreDeDeport<ThrowOnError extends boolean = false>(options: Options<UpdateTitreDeDeport2Data, ThrowOnError>): RequestResult<UpdateTitreDeDeport2Responses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateTitreDeDeport2Responses, unknown, ThrowOnError>({
            url: '/api/membres/v1/{userId}/titre-de-deport',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
}

export class rapports {
    public static attachFiles<ThrowOnError extends boolean = false>(options: Options<AttachFilesData, ThrowOnError>): RequestResult<AttachFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachFilesResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/rapports/v2/{rapportId}/files',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static detachAttachment<ThrowOnError extends boolean = false>(options: Options<DetachAttachmentData, ThrowOnError>): RequestResult<DetachAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DetachAttachmentResponses, unknown, ThrowOnError>({ url: '/api/rapports/v2/{rapportId}/files/{fileId}', ...options });
    }
    
    public static attachScreenshots<ThrowOnError extends boolean = false>(options: Options<AttachScreenshotsData, ThrowOnError>): RequestResult<AttachScreenshotsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachScreenshotsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/rapports/v2/{rapportId}/screenshots',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static getAttachmentUrl<ThrowOnError extends boolean = false>(options: Options<GetAttachmentUrlData, ThrowOnError>): RequestResult<GetAttachmentUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GetAttachmentUrlResponses, unknown, ThrowOnError>({ url: '/api/rapports/v2/{rapportId}/files/{fileId}/url', ...options });
    }
    
    public static detailRapport<ThrowOnError extends boolean = false>(options: Options<DetailRapportData, ThrowOnError>): RequestResult<DetailRapportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailRapportResponses, unknown, ThrowOnError>({ url: '/api/rapports/v2/{rapportId}', ...options });
    }
    
    public static updateRapport<ThrowOnError extends boolean = false>(options: Options<UpdateRapportData, ThrowOnError>): RequestResult<UpdateRapportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<UpdateRapportResponses, unknown, ThrowOnError>({
            url: '/api/rapports/v2/{rapportId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateRapportRuleValidation<ThrowOnError extends boolean = false>(options: Options<UpdateRapportRuleValidationData, ThrowOnError>): RequestResult<UpdateRapportRuleValidationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateRapportRuleValidationResponses, unknown, ThrowOnError>({
            url: '/api/rapports/v2/{rapportId}/rules/{ruleId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
}

export class archivedSessions {
    public static listArchivedSessions<ThrowOnError extends boolean = false>(options?: Options<ListArchivedSessionsData, ThrowOnError>): RequestResult<ListArchivedSessionsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListArchivedSessionsResponses, unknown, ThrowOnError>({ url: '/api/archived-sessions/v1', ...options });
    }
}

export class sessions {
    public static listSessionsOfTypeGardeDesSceaux<ThrowOnError extends boolean = false>(options?: Options<ListSessionsOfTypeGardeDesSceauxData, ThrowOnError>): RequestResult<ListSessionsOfTypeGardeDesSceauxResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListSessionsOfTypeGardeDesSceauxResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/garde-des-sceaux', ...options });
    }
    
    public static countUsersNewSessions<ThrowOnError extends boolean = false>(options?: Options<CountUsersNewSessionsData, ThrowOnError>): RequestResult<CountUsersNewSessionsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<CountUsersNewSessionsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/new/count', ...options });
    }
    
    public static validateSession<ThrowOnError extends boolean = false>(options: Options<ValidateSessionData, ThrowOnError>): RequestResult<ValidateSessionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ValidateSessionResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/validation', ...options });
    }
    
    public static archiveSession<ThrowOnError extends boolean = false>(options: Options<ArchiveSessionData, ThrowOnError>): RequestResult<ArchiveSessionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ArchiveSessionResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/archive', ...options });
    }
    
    public static detailSessionComment<ThrowOnError extends boolean = false>(options: Options<DetailSessionCommentData, ThrowOnError>): RequestResult<DetailSessionCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailSessionCommentResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/comment', ...options });
    }
    
    public static writeSessionComment<ThrowOnError extends boolean = false>(options: Options<WriteSessionCommentData, ThrowOnError>): RequestResult<WriteSessionCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteSessionCommentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/comment',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static createSessionFromLodam<ThrowOnError extends boolean = false>(options: Options<CreateSessionFromLodamData, ThrowOnError>): RequestResult<CreateSessionFromLodamResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateSessionFromLodamResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/lodam',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static updateSessionObservers<ThrowOnError extends boolean = false>(options: Options<UpdateSessionObserversData, ThrowOnError>): RequestResult<UpdateSessionObserversResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<UpdateSessionObserversResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/lodam/{sessionId}/observers',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static affectRapporteurs<ThrowOnError extends boolean = false>(options: Options<AffectRapporteursData, ThrowOnError>): RequestResult<AffectRapporteursResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AffectRapporteursResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/rapporteurs',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateNominationFilesPriorities<ThrowOnError extends boolean = false>(options: Options<UpdateNominationFilesPrioritiesData, ThrowOnError>): RequestResult<UpdateNominationFilesPrioritiesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateNominationFilesPrioritiesResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/priorities',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listNominationFilesAsExcel<ThrowOnError extends boolean = false>(options: Options<ListNominationFilesAsExcelData, ThrowOnError>): RequestResult<ListNominationFilesAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListNominationFilesAsExcelResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files.xlsx', ...options });
    }
    
    public static listSessionAuditionsAsExcel<ThrowOnError extends boolean = false>(options: Options<ListSessionAuditionsAsExcelData, ThrowOnError>): RequestResult<ListSessionAuditionsAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListSessionAuditionsAsExcelResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/auditions.xlsx', ...options });
    }
    
    public static publishSessionAuditions<ThrowOnError extends boolean = false>(options: Options<PublishSessionAuditionsData, ThrowOnError>): RequestResult<PublishSessionAuditionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<PublishSessionAuditionsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/auditions/publications', ...options });
    }
    
    public static detailLastSessionAuditionsPublication<ThrowOnError extends boolean = false>(options: Options<DetailLastSessionAuditionsPublicationData, ThrowOnError>): RequestResult<DetailLastSessionAuditionsPublicationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailLastSessionAuditionsPublicationResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/auditions/publications/last', ...options });
    }
    
    public static countSessionAuditions<ThrowOnError extends boolean = false>(options: Options<CountSessionAuditionsData, ThrowOnError>): RequestResult<CountSessionAuditionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CountSessionAuditionsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/auditions/counts', ...options });
    }
    
    public static listSessionAuditions<ThrowOnError extends boolean = false>(options: Options<ListSessionAuditionsData, ThrowOnError>): RequestResult<ListSessionAuditionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListSessionAuditionsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/auditions', ...options });
    }
    
    public static listMissingEvaluationsAsExcel<ThrowOnError extends boolean = false>(options: Options<ListMissingEvaluationsAsExcelData, ThrowOnError>): RequestResult<ListMissingEvaluationsAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMissingEvaluationsAsExcelResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/missing-evaluations.xlsx', ...options });
    }
    
    public static listNominationFiles<ThrowOnError extends boolean = false>(options: Options<ListNominationFilesData, ThrowOnError>): RequestResult<ListNominationFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListNominationFilesResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files', ...options });
    }
    
    public static detailAffectationHistory<ThrowOnError extends boolean = false>(options: Options<DetailAffectationHistoryData, ThrowOnError>): RequestResult<DetailAffectationHistoryResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailAffectationHistoryResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/rapporteurs/versions/history', ...options });
    }
    
    public static countUnaffectedNominationFiles<ThrowOnError extends boolean = false>(options: Options<CountUnaffectedNominationFilesData, ThrowOnError>): RequestResult<CountUnaffectedNominationFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CountUnaffectedNominationFilesResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/rapporteurs/versions/last/unaffected-count', ...options });
    }
    
    public static countNominationFilesByStatus<ThrowOnError extends boolean = false>(options: Options<CountNominationFilesByStatusData, ThrowOnError>): RequestResult<CountNominationFilesByStatusResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CountNominationFilesByStatusResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/status-counts', ...options });
    }
    
    public static listCurrentlyAffectedRapporteurs<ThrowOnError extends boolean = false>(options: Options<ListCurrentlyAffectedRapporteursData, ThrowOnError>): RequestResult<ListCurrentlyAffectedRapporteursResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCurrentlyAffectedRapporteursResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/rapporteurs/versions/last/membres', ...options });
    }
    
    public static publishNominationSessionAffectationsVersion<ThrowOnError extends boolean = false>(options: Options<PublishNominationSessionAffectationsVersionData, ThrowOnError>): RequestResult<PublishNominationSessionAffectationsVersionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<PublishNominationSessionAffectationsVersionResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/rapporteurs/versions', ...options });
    }
    
    public static autoAffectation<ThrowOnError extends boolean = false>(options: Options<AutoAffectationData, ThrowOnError>): RequestResult<AutoAffectationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AutoAffectationResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/auto-affectation',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateNominationFileComment<ThrowOnError extends boolean = false>(options: Options<UpdateNominationFileCommentData, ThrowOnError>): RequestResult<UpdateNominationFileCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<UpdateNominationFileCommentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/comment',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateNominationFileMissingEvaluation<ThrowOnError extends boolean = false>(options: Options<UpdateNominationFileMissingEvaluationData, ThrowOnError>): RequestResult<UpdateNominationFileMissingEvaluationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateNominationFileMissingEvaluationResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/missing-evaluation',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateNominationFileMissingEvaluationComment<ThrowOnError extends boolean = false>(options: Options<UpdateNominationFileMissingEvaluationCommentData, ThrowOnError>): RequestResult<UpdateNominationFileMissingEvaluationCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<UpdateNominationFileMissingEvaluationCommentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/missing-evaluation/comment',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateMembresDeportes<ThrowOnError extends boolean = false>(options: Options<UpdateMembresDeportesData, ThrowOnError>): RequestResult<UpdateMembresDeportesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateMembresDeportesResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/membres-deportes',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateNominationFilesMembresDeportes<ThrowOnError extends boolean = false>(options: Options<UpdateNominationFilesMembresDeportesData, ThrowOnError>): RequestResult<UpdateNominationFilesMembresDeportesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateNominationFilesMembresDeportesResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/membres-deportes',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static detailNominationFileAuditionHistory<ThrowOnError extends boolean = false>(options: Options<DetailNominationFileAuditionHistoryData, ThrowOnError>): RequestResult<DetailNominationFileAuditionHistoryResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailNominationFileAuditionHistoryResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/audition/history', ...options });
    }
    
    public static updateNominationFileAuditionRequest<ThrowOnError extends boolean = false>(options: Options<UpdateNominationFileAuditionRequestData, ThrowOnError>): RequestResult<UpdateNominationFileAuditionRequestResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateNominationFileAuditionRequestResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/audition/request',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateNominationFileAuditionDate<ThrowOnError extends boolean = false>(options: Options<UpdateNominationFileAuditionDateData, ThrowOnError>): RequestResult<UpdateNominationFileAuditionDateResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateNominationFileAuditionDateResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/audition/schedule',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static defineNominationFilesOutcome<ThrowOnError extends boolean = false>(options: Options<DefineNominationFilesOutcomeData, ThrowOnError>): RequestResult<DefineNominationFilesOutcomeResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<DefineNominationFilesOutcomeResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/outcome',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static defineNominationFileOutcome<ThrowOnError extends boolean = false>(options: Options<DefineNominationFileOutcomeData, ThrowOnError>): RequestResult<DefineNominationFileOutcomeResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<DefineNominationFileOutcomeResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/outcome',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static hideNominationFileAlert<ThrowOnError extends boolean = false>(options: Options<HideNominationFileAlertData, ThrowOnError>): RequestResult<HideNominationFileAlertResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<HideNominationFileAlertResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/file/{nominationFileId}/alert', ...options });
    }
    
    public static uploadSessionAttachments<ThrowOnError extends boolean = false>(options: Options<UploadSessionAttachmentsData, ThrowOnError>): RequestResult<UploadSessionAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UploadSessionAttachmentsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/multiattachments',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static removeSessionAttachment<ThrowOnError extends boolean = false>(options: Options<RemoveSessionAttachmentData, ThrowOnError>): RequestResult<RemoveSessionAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RemoveSessionAttachmentResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/attachments/{fileId}', ...options });
    }
    
    public static createNominationSessionAttachmentUrl<ThrowOnError extends boolean = false>(options: Options<CreateNominationSessionAttachmentUrlData, ThrowOnError>): RequestResult<CreateNominationSessionAttachmentUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CreateNominationSessionAttachmentUrlResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/attachments/{fileId}', ...options });
    }
    
    public static renameSessionAttachment<ThrowOnError extends boolean = false>(options: Options<RenameSessionAttachmentData, ThrowOnError>): RequestResult<RenameSessionAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenameSessionAttachmentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/attachments/{fileId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listNominationSessionAttachments<ThrowOnError extends boolean = false>(options: Options<ListNominationSessionAttachmentsData, ThrowOnError>): RequestResult<ListNominationSessionAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListNominationSessionAttachmentsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/attachments', ...options });
    }
    
    public static listNominationFileAttachments<ThrowOnError extends boolean = false>(options: Options<ListNominationFileAttachmentsData, ThrowOnError>): RequestResult<ListNominationFileAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListNominationFileAttachmentsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/attachments', ...options });
    }
    
    public static uploadNominationFileAttachments<ThrowOnError extends boolean = false>(options: Options<UploadNominationFileAttachmentsData, ThrowOnError>): RequestResult<UploadNominationFileAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UploadNominationFileAttachmentsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/attachments',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static removeNominationFileAttachment<ThrowOnError extends boolean = false>(options: Options<RemoveNominationFileAttachmentData, ThrowOnError>): RequestResult<RemoveNominationFileAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RemoveNominationFileAttachmentResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/attachments/{fileId}', ...options });
    }
    
    public static createNominationFileAttachmentUrl<ThrowOnError extends boolean = false>(options: Options<CreateNominationFileAttachmentUrlData, ThrowOnError>): RequestResult<CreateNominationFileAttachmentUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CreateNominationFileAttachmentUrlResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/attachments/{fileId}', ...options });
    }
    
    public static renameNominationFileAttachment<ThrowOnError extends boolean = false>(options: Options<RenameNominationFileAttachmentData, ThrowOnError>): RequestResult<RenameNominationFileAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenameNominationFileAttachmentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/attachments/{fileId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static detailNominationFile<ThrowOnError extends boolean = false>(options: Options<DetailNominationFileData, ThrowOnError>): RequestResult<DetailNominationFileResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailNominationFileResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}', ...options });
    }
    
    public static deleteNominationSession<ThrowOnError extends boolean = false>(options: Options<DeleteNominationSessionData, ThrowOnError>): RequestResult<DeleteNominationSessionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteNominationSessionResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}', ...options });
    }
    
    public static detailsNominationSession<ThrowOnError extends boolean = false>(options: Options<DetailsNominationSessionData, ThrowOnError>): RequestResult<DetailsNominationSessionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsNominationSessionResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}', ...options });
    }
    
    public static updateNominationSession<ThrowOnError extends boolean = false>(options: Options<UpdateNominationSessionData, ThrowOnError>): RequestResult<UpdateNominationSessionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateNominationSessionResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static getLolfiMagistratUrl<ThrowOnError extends boolean = false>(options: Options<GetLolfiMagistratUrlData, ThrowOnError>): RequestResult<GetLolfiMagistratUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GetLolfiMagistratUrlResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/lolfi-url', ...options });
    }
}

export class syntheses {
    public static detailSynthese<ThrowOnError extends boolean = false>(options: Options<DetailSyntheseData, ThrowOnError>): RequestResult<DetailSyntheseResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailSyntheseResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese', ...options });
    }
    
    public static createSynthese<ThrowOnError extends boolean = false>(options: Options<CreateSyntheseData, ThrowOnError>): RequestResult<CreateSyntheseResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateSyntheseResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese', ...options });
    }
    
    public static detachSyntheseFiles<ThrowOnError extends boolean = false>(options: Options<DetachSyntheseFilesData, ThrowOnError>): RequestResult<DetachSyntheseFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DetachSyntheseFilesResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese/attachments', ...options });
    }
    
    public static attachSyntheseFiles<ThrowOnError extends boolean = false>(options: Options<AttachSyntheseFilesData, ThrowOnError>): RequestResult<AttachSyntheseFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachSyntheseFilesResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese/attachments',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static renameSyntheseAttachment<ThrowOnError extends boolean = false>(options: Options<RenameSyntheseAttachmentData, ThrowOnError>): RequestResult<RenameSyntheseAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenameSyntheseAttachmentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese/attachments/{fileId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static includeFilesInContent<ThrowOnError extends boolean = false>(options: Options<IncludeFilesInContentData, ThrowOnError>): RequestResult<IncludeFilesInContentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<IncludeFilesInContentResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese/screenshots',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static writeSynthese<ThrowOnError extends boolean = false>(options: Options<WriteSyntheseData, ThrowOnError>): RequestResult<WriteSyntheseResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteSyntheseResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese/content',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listSyntheseReaders<ThrowOnError extends boolean = false>(options: Options<ListSyntheseReadersData, ThrowOnError>): RequestResult<ListSyntheseReadersResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListSyntheseReadersResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese/readers', ...options });
    }
    
    public static updateSyntheseReadersList<ThrowOnError extends boolean = false>(options: Options<UpdateSyntheseReadersListData, ThrowOnError>): RequestResult<UpdateSyntheseReadersListResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateSyntheseReadersListResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese/readers',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static generateAttachmentPublicUrl<ThrowOnError extends boolean = false>(options: Options<GenerateAttachmentPublicUrlData, ThrowOnError>): RequestResult<GenerateAttachmentPublicUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateAttachmentPublicUrlResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/synthese/attachments/{fileId}/url', ...options });
    }
}

export class juridictions {
    public static search<ThrowOnError extends boolean = false>(options?: Options<SearchData, ThrowOnError>): RequestResult<SearchResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<SearchResponses, unknown, ThrowOnError>({ url: '/api/juridictions/v1', ...options });
    }
}

export class ingest {
    public static ingestLolfiArchive<ThrowOnError extends boolean = false>(options: Options<IngestLolfiArchiveData, ThrowOnError>): RequestResult<IngestLolfiArchiveResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<IngestLolfiArchiveResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/ingest/v1/lolfi',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
}

export class jobs {
    public static listJobs<ThrowOnError extends boolean = false>(options?: Options<ListJobsData, ThrowOnError>): RequestResult<ListJobsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListJobsResponses, unknown, ThrowOnError>({ url: '/api/jobs/v1', ...options });
    }
    
    public static detailsJob<ThrowOnError extends boolean = false>(options: Options<DetailsJobData, ThrowOnError>): RequestResult<DetailsJobResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsJobResponses, unknown, ThrowOnError>({ url: '/api/jobs/v1/{jobId}', ...options });
    }
}

export class docs {
    public static listSecretairesDeSeance<ThrowOnError extends boolean = false>(options?: Options<ListSecretairesDeSeanceData, ThrowOnError>): RequestResult<ListSecretairesDeSeanceResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListSecretairesDeSeanceResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/secretaires-de-seance', ...options });
    }
    
    public static searchRepresentantDsj<ThrowOnError extends boolean = false>(options?: Options<SearchRepresentantDsjData, ThrowOnError>): RequestResult<SearchRepresentantDsjResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<SearchRepresentantDsjResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/representants-dsj', ...options });
    }
    
    public static createRepresentantDsj<ThrowOnError extends boolean = false>(options: Options<CreateRepresentantDsjData, ThrowOnError>): RequestResult<CreateRepresentantDsjResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateRepresentantDsjResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/representants-dsj',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findDocsMembres<ThrowOnError extends boolean = false>(options: Options<FindDocsMembresData, ThrowOnError>): RequestResult<FindDocsMembresResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindDocsMembresResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/membres', ...options });
    }
    
    public static findSessionDocs<ThrowOnError extends boolean = false>(options: Options<FindSessionDocsData, ThrowOnError>): RequestResult<FindSessionDocsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindSessionDocsResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/docs', ...options });
    }
    
    public static isSessionReadyForDocGeneration<ThrowOnError extends boolean = false>(options: Options<IsSessionReadyForDocGenerationData, ThrowOnError>): RequestResult<IsSessionReadyForDocGenerationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<IsSessionReadyForDocGenerationResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/readiness', ...options });
    }
    
    public static findOrdreDuJourPropositions<ThrowOnError extends boolean = false>(options: Options<FindOrdreDuJourPropositionsData, ThrowOnError>): RequestResult<FindOrdreDuJourPropositionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindOrdreDuJourPropositionsResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/propositions', ...options });
    }
    
    public static createOrdreDuJour<ThrowOnError extends boolean = false>(options: Options<CreateOrdreDuJourData, ThrowOnError>): RequestResult<CreateOrdreDuJourResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateOrdreDuJourResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/sessions/{sessionId}/ordres-du-jour',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateOrdreDuJourMetadata<ThrowOnError extends boolean = false>(options: Options<UpdateOrdreDuJourMetadataData, ThrowOnError>): RequestResult<UpdateOrdreDuJourMetadataResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateOrdreDuJourMetadataResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/metadata',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static detailsOrdreDuJourPropositions<ThrowOnError extends boolean = false>(options: Options<DetailsOrdreDuJourPropositionsData, ThrowOnError>): RequestResult<DetailsOrdreDuJourPropositionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsOrdreDuJourPropositionsResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/propositions', ...options });
    }
    
    public static updateOrdreDuJourPropositions<ThrowOnError extends boolean = false>(options: Options<UpdateOrdreDuJourPropositionsData, ThrowOnError>): RequestResult<UpdateOrdreDuJourPropositionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateOrdreDuJourPropositionsResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/propositions',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static detailsSessionOrdreDuJour<ThrowOnError extends boolean = false>(options: Options<DetailsSessionOrdreDuJourData, ThrowOnError>): RequestResult<DetailsSessionOrdreDuJourResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsSessionOrdreDuJourResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/ordres-du-jour/{ordreDuJourId}', ...options });
    }
    
    public static generateOrdreDuJourHtml<ThrowOnError extends boolean = false>(options: Options<GenerateOrdreDuJourHtmlData, ThrowOnError>): RequestResult<GenerateOrdreDuJourHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateOrdreDuJourHtmlResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}.html', ...options });
    }
    
    public static generateOrdreDuJourPdf<ThrowOnError extends boolean = false>(options: Options<GenerateOrdreDuJourPdfData, ThrowOnError>): RequestResult<GenerateOrdreDuJourPdfResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateOrdreDuJourPdfResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}.pdf', ...options });
    }
    
    public static deleteOrdreDuJour<ThrowOnError extends boolean = false>(options: Options<DeleteOrdreDuJourData, ThrowOnError>): RequestResult<DeleteOrdreDuJourResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteOrdreDuJourResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}', ...options });
    }
    
    public static detailsOrdreDuJourMetadata<ThrowOnError extends boolean = false>(options: Options<DetailsOrdreDuJourMetadataData, ThrowOnError>): RequestResult<DetailsOrdreDuJourMetadataResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsOrdreDuJourMetadataResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}', ...options });
    }
    
    public static detailsOrdreDuJourDocumentBlocks<ThrowOnError extends boolean = false>(options: Options<DetailsOrdreDuJourDocumentBlocksData, ThrowOnError>): RequestResult<DetailsOrdreDuJourDocumentBlocksResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsOrdreDuJourDocumentBlocksResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/blocks', ...options });
    }
    
    public static resetOrdreDuJourPropositionBlock<ThrowOnError extends boolean = false>(options: Options<ResetOrdreDuJourPropositionBlockData, ThrowOnError>): RequestResult<ResetOrdreDuJourPropositionBlockResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetOrdreDuJourPropositionBlockResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/blocks/propositions/{propositionId}', ...options });
    }
    
    public static editOrdreDuJourPropositionBlock<ThrowOnError extends boolean = false>(options: Options<EditOrdreDuJourPropositionBlockData, ThrowOnError>): RequestResult<EditOrdreDuJourPropositionBlockResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditOrdreDuJourPropositionBlockResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/blocks/propositions/{propositionId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static validateOrdreDuJour<ThrowOnError extends boolean = false>(options: Options<ValidateOrdreDuJourData, ThrowOnError>): RequestResult<ValidateOrdreDuJourResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ValidateOrdreDuJourResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/validation', ...options });
    }
    
    public static discardOrdreDuJourDraft<ThrowOnError extends boolean = false>(options: Options<DiscardOrdreDuJourDraftData, ThrowOnError>): RequestResult<DiscardOrdreDuJourDraftResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DiscardOrdreDuJourDraftResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/draft', ...options });
    }
    
    public static detailsSessionProcesVerbal<ThrowOnError extends boolean = false>(options: Options<DetailsSessionProcesVerbalData, ThrowOnError>): RequestResult<DetailsSessionProcesVerbalResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsSessionProcesVerbalResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/proces-verbaux/{procesVerbalId}', ...options });
    }
    
    public static createProcesVerbal<ThrowOnError extends boolean = false>(options: Options<CreateProcesVerbalData, ThrowOnError>): RequestResult<CreateProcesVerbalResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateProcesVerbalResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/sessions/{sessionId}/proces-verbaux',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listOrdresDuJourForNewProcesVerbal<ThrowOnError extends boolean = false>(options: Options<ListOrdresDuJourForNewProcesVerbalData, ThrowOnError>): RequestResult<ListOrdresDuJourForNewProcesVerbalResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListOrdresDuJourForNewProcesVerbalResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/new-proces-verbaux/ordres-du-jour', ...options });
    }
    
    public static generateProcesVerbalHtml<ThrowOnError extends boolean = false>(options: Options<GenerateProcesVerbalHtmlData, ThrowOnError>): RequestResult<GenerateProcesVerbalHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateProcesVerbalHtmlResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}.html', ...options });
    }
    
    public static generateProcesVerbalPdf<ThrowOnError extends boolean = false>(options: Options<GenerateProcesVerbalPdfData, ThrowOnError>): RequestResult<GenerateProcesVerbalPdfResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateProcesVerbalPdfResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}.pdf', ...options });
    }
    
    public static deleteProcesVerbal<ThrowOnError extends boolean = false>(options: Options<DeleteProcesVerbalData, ThrowOnError>): RequestResult<DeleteProcesVerbalResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteProcesVerbalResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}', ...options });
    }
    
    public static detailsProcesVerbal<ThrowOnError extends boolean = false>(options: Options<DetailsProcesVerbalData, ThrowOnError>): RequestResult<DetailsProcesVerbalResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsProcesVerbalResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}', ...options });
    }
    
    public static updateProcesVerbal<ThrowOnError extends boolean = false>(options: Options<UpdateProcesVerbalData, ThrowOnError>): RequestResult<UpdateProcesVerbalResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateProcesVerbalResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/proces-verbaux/{procesVerbalId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static validateProcesVerbal<ThrowOnError extends boolean = false>(options: Options<ValidateProcesVerbalData, ThrowOnError>): RequestResult<ValidateProcesVerbalResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ValidateProcesVerbalResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/validation', ...options });
    }
    
    public static discardProcesVerbalDraft<ThrowOnError extends boolean = false>(options: Options<DiscardProcesVerbalDraftData, ThrowOnError>): RequestResult<DiscardProcesVerbalDraftResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DiscardProcesVerbalDraftResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/draft', ...options });
    }
    
    public static detailsProcesVerbalDocument<ThrowOnError extends boolean = false>(options: Options<DetailsProcesVerbalDocumentData, ThrowOnError>): RequestResult<DetailsProcesVerbalDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsProcesVerbalDocumentResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks', ...options });
    }
    
    public static resetProcesVerbalIntro<ThrowOnError extends boolean = false>(options: Options<ResetProcesVerbalIntroData, ThrowOnError>): RequestResult<ResetProcesVerbalIntroResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetProcesVerbalIntroResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/intro', ...options });
    }
    
    public static editProcesVerbalIntro<ThrowOnError extends boolean = false>(options: Options<EditProcesVerbalIntroData, ThrowOnError>): RequestResult<EditProcesVerbalIntroResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditProcesVerbalIntroResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/intro',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetProcesVerbalConclusion<ThrowOnError extends boolean = false>(options: Options<ResetProcesVerbalConclusionData, ThrowOnError>): RequestResult<ResetProcesVerbalConclusionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetProcesVerbalConclusionResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/conclusion', ...options });
    }
    
    public static editProcesVerbalConclusion<ThrowOnError extends boolean = false>(options: Options<EditProcesVerbalConclusionData, ThrowOnError>): RequestResult<EditProcesVerbalConclusionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditProcesVerbalConclusionResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/conclusion',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetProcesVerbalSectionTitle<ThrowOnError extends boolean = false>(options: Options<ResetProcesVerbalSectionTitleData, ThrowOnError>): RequestResult<ResetProcesVerbalSectionTitleResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetProcesVerbalSectionTitleResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/{outcome}/title', ...options });
    }
    
    public static editProcesVerbalSectionTitle<ThrowOnError extends boolean = false>(options: Options<EditProcesVerbalSectionTitleData, ThrowOnError>): RequestResult<EditProcesVerbalSectionTitleResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditProcesVerbalSectionTitleResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/{outcome}/title',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetProcesVerbalSectionIntro<ThrowOnError extends boolean = false>(options: Options<ResetProcesVerbalSectionIntroData, ThrowOnError>): RequestResult<ResetProcesVerbalSectionIntroResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetProcesVerbalSectionIntroResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/{outcome}/intro', ...options });
    }
    
    public static editProcesVerbalSectionIntro<ThrowOnError extends boolean = false>(options: Options<EditProcesVerbalSectionIntroData, ThrowOnError>): RequestResult<EditProcesVerbalSectionIntroResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditProcesVerbalSectionIntroResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/{outcome}/intro',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetProcesVerbalProposition<ThrowOnError extends boolean = false>(options: Options<ResetProcesVerbalPropositionData, ThrowOnError>): RequestResult<ResetProcesVerbalPropositionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetProcesVerbalPropositionResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/propositions/{propositionId}', ...options });
    }
    
    public static deleteProcesVerbalPropositionNote<ThrowOnError extends boolean = false>(options: Options<DeleteProcesVerbalPropositionNoteData, ThrowOnError>): RequestResult<DeleteProcesVerbalPropositionNoteResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteProcesVerbalPropositionNoteResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/propositions/{propositionId}/note', ...options });
    }
    
    public static editProcesVerbalPropositionNote<ThrowOnError extends boolean = false>(options: Options<EditProcesVerbalPropositionNoteData, ThrowOnError>): RequestResult<EditProcesVerbalPropositionNoteResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditProcesVerbalPropositionNoteResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/propositions/{propositionId}/note',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetProcesVerbalPropositionNote<ThrowOnError extends boolean = false>(options: Options<ResetProcesVerbalPropositionNoteData, ThrowOnError>): RequestResult<ResetProcesVerbalPropositionNoteResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetProcesVerbalPropositionNoteResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/propositions/{propositionId}/note/edition', ...options });
    }
    
    public static listNoticeDeRestitutionOrdresDuJour<ThrowOnError extends boolean = false>(options?: Options<ListNoticeDeRestitutionOrdresDuJourData, ThrowOnError>): RequestResult<ListNoticeDeRestitutionOrdresDuJourResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListNoticeDeRestitutionOrdresDuJourResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/ordres-du-jour', ...options });
    }
    
    public static generateNoticeDeRestitutionHtml<ThrowOnError extends boolean = false>(options: Options<GenerateNoticeDeRestitutionHtmlData, ThrowOnError>): RequestResult<GenerateNoticeDeRestitutionHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateNoticeDeRestitutionHtmlResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}.html', ...options });
    }
    
    public static validateNoticeDeRestitution<ThrowOnError extends boolean = false>(options: Options<ValidateNoticeDeRestitutionData, ThrowOnError>): RequestResult<ValidateNoticeDeRestitutionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ValidateNoticeDeRestitutionResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/validation', ...options });
    }
    
    public static listNoticesDeRestitutionRestitue<ThrowOnError extends boolean = false>(options?: Options<ListNoticesDeRestitutionRestitueData, ThrowOnError>): RequestResult<ListNoticesDeRestitutionRestitueResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListNoticesDeRestitutionRestitueResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/restituees', ...options });
    }
    
    public static deleteNoticeDeRestitution<ThrowOnError extends boolean = false>(options: Options<DeleteNoticeDeRestitutionData, ThrowOnError>): RequestResult<DeleteNoticeDeRestitutionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteNoticeDeRestitutionResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}', ...options });
    }
    
    public static detailsNoticeDeRestitutionMetadata<ThrowOnError extends boolean = false>(options: Options<DetailsNoticeDeRestitutionMetadataData, ThrowOnError>): RequestResult<DetailsNoticeDeRestitutionMetadataResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsNoticeDeRestitutionMetadataResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}', ...options });
    }
    
    public static updateNoticeDeRestitution<ThrowOnError extends boolean = false>(options: Options<UpdateNoticeDeRestitutionData, ThrowOnError>): RequestResult<UpdateNoticeDeRestitutionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateNoticeDeRestitutionResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listNoticesDeRestitutionARestituer<ThrowOnError extends boolean = false>(options?: Options<ListNoticesDeRestitutionARestituerData, ThrowOnError>): RequestResult<ListNoticesDeRestitutionARestituerResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListNoticesDeRestitutionARestituerResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution', ...options });
    }
    
    public static createNoticeDeRestitution<ThrowOnError extends boolean = false>(options: Options<CreateNoticeDeRestitutionData, ThrowOnError>): RequestResult<CreateNoticeDeRestitutionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateNoticeDeRestitutionResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/notices-de-restitution',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static detailsNoticeDeRestitutionPdfDocument<ThrowOnError extends boolean = false>(options: Options<DetailsNoticeDeRestitutionPdfDocumentData, ThrowOnError>): RequestResult<DetailsNoticeDeRestitutionPdfDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsNoticeDeRestitutionPdfDocumentResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/url', ...options });
    }
    
    public static updateNoticeDeRestitutionHtml<ThrowOnError extends boolean = false>(options: Options<UpdateNoticeDeRestitutionHtmlData, ThrowOnError>): RequestResult<UpdateNoticeDeRestitutionHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<UpdateNoticeDeRestitutionHtmlResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/html',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static resetNoticeDeRestitutionDocument<ThrowOnError extends boolean = false>(options: Options<ResetNoticeDeRestitutionDocumentData, ThrowOnError>): RequestResult<ResetNoticeDeRestitutionDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetNoticeDeRestitutionDocumentResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/document', ...options });
    }
    
    public static cancelRestitution<ThrowOnError extends boolean = false>(options: Options<CancelRestitutionData, ThrowOnError>): RequestResult<CancelRestitutionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<CancelRestitutionResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/restitution', ...options });
    }
    
    public static restituerNoticeDeRestitution<ThrowOnError extends boolean = false>(options: Options<RestituerNoticeDeRestitutionData, ThrowOnError>): RequestResult<RestituerNoticeDeRestitutionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<RestituerNoticeDeRestitutionResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/restitution',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
}

export class magistrats {
    public static searchMagistrats<ThrowOnError extends boolean = false>(options?: Options<SearchMagistratsData, ThrowOnError>): RequestResult<SearchMagistratsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<SearchMagistratsResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1', ...options });
    }
    
    public static listUnrecognisedMagistratEmails<ThrowOnError extends boolean = false>(options?: Options<ListUnrecognisedMagistratEmailsData, ThrowOnError>): RequestResult<ListUnrecognisedMagistratEmailsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListUnrecognisedMagistratEmailsResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/unrecognised-emails', ...options });
    }
    
    public static attachUnrecognisedMagistratEmail<ThrowOnError extends boolean = false>(options: Options<AttachUnrecognisedMagistratEmailData, ThrowOnError>): RequestResult<AttachUnrecognisedMagistratEmailResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachUnrecognisedMagistratEmailResponses, unknown, ThrowOnError>({
            url: '/api/magistrats/v1/unrecognised-emails/{id}/attachment',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static dismissUnrecognisedMagistratEmail<ThrowOnError extends boolean = false>(options: Options<DismissUnrecognisedMagistratEmailData, ThrowOnError>): RequestResult<DismissUnrecognisedMagistratEmailResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DismissUnrecognisedMagistratEmailResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/unrecognised-emails/{id}', ...options });
    }
    
    public static detailMagistrat<ThrowOnError extends boolean = false>(options: Options<DetailMagistratData, ThrowOnError>): RequestResult<DetailMagistratResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailMagistratResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/{magistratId}', ...options });
    }
    
    public static listMagistratEmails<ThrowOnError extends boolean = false>(options: Options<ListMagistratEmailsData, ThrowOnError>): RequestResult<ListMagistratEmailsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMagistratEmailsResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/{magistratId}/emails', ...options });
    }
    
    public static detachMagistratEmail<ThrowOnError extends boolean = false>(options: Options<DetachMagistratEmailData, ThrowOnError>): RequestResult<DetachMagistratEmailResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DetachMagistratEmailResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/{magistratId}/emails/{attachedEmailId}', ...options });
    }
    
    public static listMagistratPhoneNumbers<ThrowOnError extends boolean = false>(options: Options<ListMagistratPhoneNumbersData, ThrowOnError>): RequestResult<ListMagistratPhoneNumbersResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMagistratPhoneNumbersResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/{magistratId}/phone-numbers', ...options });
    }
    
    public static addMagistratPhoneNumber<ThrowOnError extends boolean = false>(options: Options<AddMagistratPhoneNumberData, ThrowOnError>): RequestResult<AddMagistratPhoneNumberResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AddMagistratPhoneNumberResponses, unknown, ThrowOnError>({
            url: '/api/magistrats/v1/{magistratId}/phone-numbers',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static deleteMagistratPhoneNumber<ThrowOnError extends boolean = false>(options: Options<DeleteMagistratPhoneNumberData, ThrowOnError>): RequestResult<DeleteMagistratPhoneNumberResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteMagistratPhoneNumberResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/{magistratId}/phone-numbers/{phoneNumberId}', ...options });
    }
    
    public static updateMagistratPhoneNumber<ThrowOnError extends boolean = false>(options: Options<UpdateMagistratPhoneNumberData, ThrowOnError>): RequestResult<UpdateMagistratPhoneNumberResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<UpdateMagistratPhoneNumberResponses, unknown, ThrowOnError>({
            url: '/api/magistrats/v1/{magistratId}/phone-numbers/{phoneNumberId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static identifyMagistrat<ThrowOnError extends boolean = false>(options: Options<IdentifyMagistratData, ThrowOnError>): RequestResult<IdentifyMagistratResponses, IdentifyMagistratErrors, ThrowOnError> {
        return (options.client ?? client).post<IdentifyMagistratResponses, IdentifyMagistratErrors, ThrowOnError>({
            security: [{ scheme: 'bearer', type: 'http' }],
            url: '/api/public/v1/magistrats/identification',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findMagistratStatus<ThrowOnError extends boolean = false>(options: Options<FindMagistratStatusData, ThrowOnError>): RequestResult<FindMagistratStatusResponses, FindMagistratStatusErrors, ThrowOnError> {
        return (options.client ?? client).get<FindMagistratStatusResponses, FindMagistratStatusErrors, ThrowOnError>({
            security: [{ scheme: 'bearer', type: 'http' }],
            url: '/api/public/v1/magistrats/{magistratId}/status',
            ...options
        });
    }
    
    public static listMagistratNominationFiles<ThrowOnError extends boolean = false>(options: Options<ListMagistratNominationFilesData, ThrowOnError>): RequestResult<ListMagistratNominationFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMagistratNominationFilesResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/{magistratId}/nomination-files', ...options });
    }
    
    public static listMagistratObservations<ThrowOnError extends boolean = false>(options: Options<ListMagistratObservationsData, ThrowOnError>): RequestResult<ListMagistratObservationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMagistratObservationsResponses, unknown, ThrowOnError>({ url: '/api/magistrats/v1/{magistratId}/observations', ...options });
    }
}

export class observations {
    public static listFollowedUpObservations<ThrowOnError extends boolean = false>(options: Options<ListFollowedUpObservationsData, ThrowOnError>): RequestResult<ListFollowedUpObservationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListFollowedUpObservationsResponses, unknown, ThrowOnError>({ url: '/api/observations/v1', ...options });
    }
    
    public static listFollowedUpObservationsAsExcel<ThrowOnError extends boolean = false>(options?: Options<ListFollowedUpObservationsAsExcelData, ThrowOnError>): RequestResult<ListFollowedUpObservationsAsExcelResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListFollowedUpObservationsAsExcelResponses, unknown, ThrowOnError>({ url: '/api/observations/v1/export.xlsx', ...options });
    }
    
    public static listFollowedUpObservationSessionYears<ThrowOnError extends boolean = false>(options: Options<ListFollowedUpObservationSessionYearsData, ThrowOnError>): RequestResult<ListFollowedUpObservationSessionYearsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListFollowedUpObservationSessionYearsResponses, unknown, ThrowOnError>({ url: '/api/observations/v1/session-years', ...options });
    }
    
    public static findPriorFollowUps<ThrowOnError extends boolean = false>(options: Options<FindPriorFollowUpsData, ThrowOnError>): RequestResult<FindPriorFollowUpsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindPriorFollowUpsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/prior-follow-ups', ...options });
    }
    
    public static updateObservationBlockTracking<ThrowOnError extends boolean = false>(options: Options<UpdateObservationBlockTrackingData, ThrowOnError>): RequestResult<UpdateObservationBlockTrackingResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateObservationBlockTrackingResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/observation-blocks/{magistratId}/tracking',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listObservations<ThrowOnError extends boolean = false>(options: Options<ListObservationsData, ThrowOnError>): RequestResult<ListObservationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListObservationsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations', ...options });
    }
    
    public static createObservation<ThrowOnError extends boolean = false>(options: Options<CreateObservationData, ThrowOnError>): RequestResult<CreateObservationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateObservationResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static deleteObservation<ThrowOnError extends boolean = false>(options: Options<DeleteObservationData, ThrowOnError>): RequestResult<DeleteObservationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteObservationResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}', ...options });
    }
    
    public static getObservationDetails<ThrowOnError extends boolean = false>(options: Options<GetObservationDetailsData, ThrowOnError>): RequestResult<GetObservationDetailsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GetObservationDetailsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}', ...options });
    }
    
    public static updateObservation<ThrowOnError extends boolean = false>(options: Options<UpdateObservationData, ThrowOnError>): RequestResult<UpdateObservationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<UpdateObservationResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static getObservationFileUrl<ThrowOnError extends boolean = false>(options: Options<GetObservationFileUrlData, ThrowOnError>): RequestResult<GetObservationFileUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GetObservationFileUrlResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}/files/{fileId}/url', ...options });
    }
    
    public static renameObservationFile<ThrowOnError extends boolean = false>(options: Options<RenameObservationFileData, ThrowOnError>): RequestResult<RenameObservationFileResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenameObservationFileResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}/files/{fileId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static attachMembreCommentScreenshots<ThrowOnError extends boolean = false>(options: Options<AttachMembreCommentScreenshotsData, ThrowOnError>): RequestResult<AttachMembreCommentScreenshotsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachMembreCommentScreenshotsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}/membre-comments/screenshots',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static writeMembreComment<ThrowOnError extends boolean = false>(options: Options<WriteMembreCommentData, ThrowOnError>): RequestResult<WriteMembreCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteMembreCommentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}/membre-comments',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static scheduleObservantAudition<ThrowOnError extends boolean = false>(options: Options<ScheduleObservantAuditionData, ThrowOnError>): RequestResult<ScheduleObservantAuditionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ScheduleObservantAuditionResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}/audition/schedule',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static followUpOnObservation<ThrowOnError extends boolean = false>(options: Options<FollowUpOnObservationData, ThrowOnError>): RequestResult<FollowUpOnObservationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<FollowUpOnObservationResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}/follow-up',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listSessionObservations<ThrowOnError extends boolean = false>(options: Options<ListSessionObservationsData, ThrowOnError>): RequestResult<ListSessionObservationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListSessionObservationsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/observations', ...options });
    }
    
    public static createObservations<ThrowOnError extends boolean = false>(options: Options<CreateObservationsData, ThrowOnError>): RequestResult<CreateObservationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateObservationsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/observations',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static countSessionObservations<ThrowOnError extends boolean = false>(options: Options<CountSessionObservationsData, ThrowOnError>): RequestResult<CountSessionObservationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CountSessionObservationsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/observations/count', ...options });
    }
    
    public static listObservationsAttachments<ThrowOnError extends boolean = false>(options: Options<ListObservationsAttachmentsData, ThrowOnError>): RequestResult<ListObservationsAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListObservationsAttachmentsResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/observations/attachments', ...options });
    }
    
    public static listObservedNominationFiles<ThrowOnError extends boolean = false>(options: Options<ListObservedNominationFilesData, ThrowOnError>): RequestResult<ListObservedNominationFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListObservedNominationFilesResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/observations/observed-nomination-files', ...options });
    }
    
    public static followUpOnObservations<ThrowOnError extends boolean = false>(options: Options<FollowUpOnObservationsData, ThrowOnError>): RequestResult<FollowUpOnObservationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<FollowUpOnObservationsResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/observations/follow-up',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
}

export class veilleDesPostes {
    public static listCourDAppelFirstPresidents<ThrowOnError extends boolean = false>(options?: Options<ListCourDAppelFirstPresidentsData, ThrowOnError>): RequestResult<ListCourDAppelFirstPresidentsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListCourDAppelFirstPresidentsResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/cours-d-appel', ...options });
    }
    
    public static listCourDeCassationHolders<ThrowOnError extends boolean = false>(options?: Options<ListCourDeCassationHoldersData, ThrowOnError>): RequestResult<ListCourDeCassationHoldersResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListCourDeCassationHoldersResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/cour-de-cassation', ...options });
    }
    
    public static listTribunalJudiciairePresidents<ThrowOnError extends boolean = false>(options?: Options<ListTribunalJudiciairePresidentsData, ThrowOnError>): RequestResult<ListTribunalJudiciairePresidentsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListTribunalJudiciairePresidentsResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/tribunaux-judiciaires', ...options });
    }
    
    public static withdrawPosteVacancy<ThrowOnError extends boolean = false>(options: Options<WithdrawPosteVacancyData, ThrowOnError>): RequestResult<WithdrawPosteVacancyResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<WithdrawPosteVacancyResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance', ...options });
    }
    
    public static findPosteVacancy<ThrowOnError extends boolean = false>(options: Options<FindPosteVacancyData, ThrowOnError>): RequestResult<FindPosteVacancyResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindPosteVacancyResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance', ...options });
    }
    
    public static declarePosteVacancy<ThrowOnError extends boolean = false>(options: Options<DeclarePosteVacancyData, ThrowOnError>): RequestResult<DeclarePosteVacancyResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<DeclarePosteVacancyResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static listVivierOfJuridiction<ThrowOnError extends boolean = false>(options: Options<ListVivierOfJuridictionData, ThrowOnError>): RequestResult<ListVivierOfJuridictionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListVivierOfJuridictionResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/juridictions/{juridictionId}/candidatures', ...options });
    }
    
    public static listVivierOfJuridictionAsExcel<ThrowOnError extends boolean = false>(options: Options<ListVivierOfJuridictionAsExcelData, ThrowOnError>): RequestResult<ListVivierOfJuridictionAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListVivierOfJuridictionAsExcelResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/juridictions/{juridictionId}/candidatures.xlsx', ...options });
    }
    
    public static listVivierOfCourDeCassation<ThrowOnError extends boolean = false>(options: Options<ListVivierOfCourDeCassationData, ThrowOnError>): RequestResult<ListVivierOfCourDeCassationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListVivierOfCourDeCassationResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/cour-de-cassation/{fonction}/candidatures', ...options });
    }
    
    public static listVivierOfCourDeCassationAsExcel<ThrowOnError extends boolean = false>(options: Options<ListVivierOfCourDeCassationAsExcelData, ThrowOnError>): RequestResult<ListVivierOfCourDeCassationAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListVivierOfCourDeCassationAsExcelResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/cour-de-cassation/{fonction}/candidatures.xlsx', ...options });
    }
    
    public static findJuridictionComment<ThrowOnError extends boolean = false>(options: Options<FindJuridictionCommentData, ThrowOnError>): RequestResult<FindJuridictionCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindJuridictionCommentResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/juridictions/{juridictionId}/commentaire', ...options });
    }
    
    public static writeJuridictionComment<ThrowOnError extends boolean = false>(options: Options<WriteJuridictionCommentData, ThrowOnError>): RequestResult<WriteJuridictionCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteJuridictionCommentResponses, unknown, ThrowOnError>({
            url: '/api/veille-des-postes/v1/juridictions/{juridictionId}/commentaire',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findPosteComment<ThrowOnError extends boolean = false>(options: Options<FindPosteCommentData, ThrowOnError>): RequestResult<FindPosteCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindPosteCommentResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/commentaire', ...options });
    }
    
    public static writePosteComment<ThrowOnError extends boolean = false>(options: Options<WritePosteCommentData, ThrowOnError>): RequestResult<WritePosteCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WritePosteCommentResponses, unknown, ThrowOnError>({
            url: '/api/veille-des-postes/v1/titulaires/{magistratId}/commentaire',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static removePosteVacancyAttachment<ThrowOnError extends boolean = false>(options: Options<RemovePosteVacancyAttachmentData, ThrowOnError>): RequestResult<RemovePosteVacancyAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RemovePosteVacancyAttachmentResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance/pieces-jointes/{fileId}', ...options });
    }
    
    public static openPosteVacancyAttachment<ThrowOnError extends boolean = false>(options: Options<OpenPosteVacancyAttachmentData, ThrowOnError>): RequestResult<OpenPosteVacancyAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<OpenPosteVacancyAttachmentResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance/pieces-jointes/{fileId}', ...options });
    }
    
    public static renamePosteVacancyAttachment<ThrowOnError extends boolean = false>(options: Options<RenamePosteVacancyAttachmentData, ThrowOnError>): RequestResult<RenamePosteVacancyAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenamePosteVacancyAttachmentResponses, unknown, ThrowOnError>({
            url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance/pieces-jointes/{fileId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
}

export class appelsACandidatures {
    public static listAppelsACandidatures<ThrowOnError extends boolean = false>(options: Options<ListAppelsACandidaturesData, ThrowOnError>): RequestResult<ListAppelsACandidaturesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListAppelsACandidaturesResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1', ...options });
    }
    
    public static createAppelACandidatures<ThrowOnError extends boolean = false>(options: Options<CreateAppelACandidaturesData, ThrowOnError>): RequestResult<CreateAppelACandidaturesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateAppelACandidaturesResponses, unknown, ThrowOnError>({
            url: '/api/appels-a-candidatures/v1',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static restorePosteProfile<ThrowOnError extends boolean = false>(options: Options<RestorePosteProfileData, ThrowOnError>): RequestResult<RestorePosteProfileResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RestorePosteProfileResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/postes-profiles/{posteProfileId}/withdrawal', ...options });
    }
    
    public static withdrawPosteProfile<ThrowOnError extends boolean = false>(options: Options<WithdrawPosteProfileData, ThrowOnError>): RequestResult<WithdrawPosteProfileResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<WithdrawPosteProfileResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/postes-profiles/{posteProfileId}/withdrawal', ...options });
    }
    
    public static deleteAppelACandidatures<ThrowOnError extends boolean = false>(options: Options<DeleteAppelACandidaturesData, ThrowOnError>): RequestResult<DeleteAppelACandidaturesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteAppelACandidaturesResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}', ...options });
    }
    
    public static findAppelACandidatures<ThrowOnError extends boolean = false>(options: Options<FindAppelACandidaturesData, ThrowOnError>): RequestResult<FindAppelACandidaturesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindAppelACandidaturesResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}', ...options });
    }
    
    public static updateAppelACandidatures<ThrowOnError extends boolean = false>(options: Options<UpdateAppelACandidaturesData, ThrowOnError>): RequestResult<UpdateAppelACandidaturesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateAppelACandidaturesResponses, unknown, ThrowOnError>({
            url: '/api/appels-a-candidatures/v1/{appelId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findAppelACandidaturesForm<ThrowOnError extends boolean = false>(options?: Options<FindAppelACandidaturesFormData, ThrowOnError>): RequestResult<FindAppelACandidaturesFormResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<FindAppelACandidaturesFormResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/form', ...options });
    }
    
    public static listCandidatures<ThrowOnError extends boolean = false>(options: Options<ListCandidaturesData, ThrowOnError>): RequestResult<ListCandidaturesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCandidaturesResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/candidatures', ...options });
    }
    
    public static listCandidaturesAsExcel<ThrowOnError extends boolean = false>(options: Options<ListCandidaturesAsExcelData, ThrowOnError>): RequestResult<ListCandidaturesAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCandidaturesAsExcelResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/candidatures.xlsx', ...options });
    }
    
    public static findCandidature<ThrowOnError extends boolean = false>(options: Options<FindCandidatureData, ThrowOnError>): RequestResult<FindCandidatureResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindCandidatureResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/candidatures/{candidatureId}', ...options });
    }
    
    public static findCandidatureAttachment<ThrowOnError extends boolean = false>(options: Options<FindCandidatureAttachmentData, ThrowOnError>): RequestResult<FindCandidatureAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindCandidatureAttachmentResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/candidatures/{candidatureId}/attachment', ...options });
    }
    
    public static listAppelACandidaturesAttachments<ThrowOnError extends boolean = false>(options: Options<ListAppelACandidaturesAttachmentsData, ThrowOnError>): RequestResult<ListAppelACandidaturesAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListAppelACandidaturesAttachmentsResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/attachments', ...options });
    }
    
    public static addAppelACandidaturesAttachments<ThrowOnError extends boolean = false>(options: Options<AddAppelACandidaturesAttachmentsData, ThrowOnError>): RequestResult<AddAppelACandidaturesAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<AddAppelACandidaturesAttachmentsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/appels-a-candidatures/v1/{appelId}/attachments',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static removeAppelACandidaturesAttachment<ThrowOnError extends boolean = false>(options: Options<RemoveAppelACandidaturesAttachmentData, ThrowOnError>): RequestResult<RemoveAppelACandidaturesAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RemoveAppelACandidaturesAttachmentResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/attachments/{fileId}', ...options });
    }
    
    public static openAppelACandidaturesAttachment<ThrowOnError extends boolean = false>(options: Options<OpenAppelACandidaturesAttachmentData, ThrowOnError>): RequestResult<OpenAppelACandidaturesAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<OpenAppelACandidaturesAttachmentResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/attachments/{fileId}', ...options });
    }
    
    public static renameAppelACandidaturesAttachment<ThrowOnError extends boolean = false>(options: Options<RenameAppelACandidaturesAttachmentData, ThrowOnError>): RequestResult<RenameAppelACandidaturesAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenameAppelACandidaturesAttachmentResponses, unknown, ThrowOnError>({
            url: '/api/appels-a-candidatures/v1/{appelId}/attachments/{fileId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static removeAppelACandidaturesSignedDocument<ThrowOnError extends boolean = false>(options: Options<RemoveAppelACandidaturesSignedDocumentData, ThrowOnError>): RequestResult<RemoveAppelACandidaturesSignedDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RemoveAppelACandidaturesSignedDocumentResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/signed-document/{fileId}', ...options });
    }
    
    public static listAppelACandidaturesPostes<ThrowOnError extends boolean = false>(options: Options<ListAppelACandidaturesPostesData, ThrowOnError>): RequestResult<ListAppelACandidaturesPostesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListAppelACandidaturesPostesResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/postes', ...options });
    }
    
    public static publishAppelACandidatures<ThrowOnError extends boolean = false>(options: Options<PublishAppelACandidaturesData, ThrowOnError>): RequestResult<PublishAppelACandidaturesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<PublishAppelACandidaturesResponses, unknown, ThrowOnError>({
            url: '/api/appels-a-candidatures/v1/{appelId}/publication',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static deleteAppelACandidaturesDocument<ThrowOnError extends boolean = false>(options: Options<DeleteAppelACandidaturesDocumentData, ThrowOnError>): RequestResult<DeleteAppelACandidaturesDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteAppelACandidaturesDocumentResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/document', ...options });
    }
    
    public static findAppelACandidaturesDocument<ThrowOnError extends boolean = false>(options: Options<FindAppelACandidaturesDocumentData, ThrowOnError>): RequestResult<FindAppelACandidaturesDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindAppelACandidaturesDocumentResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/document', ...options });
    }
    
    public static generateAppelACandidaturesDocument<ThrowOnError extends boolean = false>(options: Options<GenerateAppelACandidaturesDocumentData, ThrowOnError>): RequestResult<GenerateAppelACandidaturesDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<GenerateAppelACandidaturesDocumentResponses, unknown, ThrowOnError>({
            url: '/api/appels-a-candidatures/v1/{appelId}/document',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateAppelACandidaturesDocument<ThrowOnError extends boolean = false>(options: Options<UpdateAppelACandidaturesDocumentData, ThrowOnError>): RequestResult<UpdateAppelACandidaturesDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateAppelACandidaturesDocumentResponses, unknown, ThrowOnError>({
            url: '/api/appels-a-candidatures/v1/{appelId}/document',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findAppelACandidaturesDocumentHtml<ThrowOnError extends boolean = false>(options: Options<FindAppelACandidaturesDocumentHtmlData, ThrowOnError>): RequestResult<FindAppelACandidaturesDocumentHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindAppelACandidaturesDocumentHtmlResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/document.html', ...options });
    }
    
    public static changeAppelACandidaturesDocumentRecipients<ThrowOnError extends boolean = false>(options: Options<ChangeAppelACandidaturesDocumentRecipientsData, ThrowOnError>): RequestResult<ChangeAppelACandidaturesDocumentRecipientsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ChangeAppelACandidaturesDocumentRecipientsResponses, unknown, ThrowOnError>({
            url: '/api/appels-a-candidatures/v1/{appelId}/document/recipients',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetAppelACandidaturesDocumentText<ThrowOnError extends boolean = false>(options: Options<ResetAppelACandidaturesDocumentTextData, ThrowOnError>): RequestResult<ResetAppelACandidaturesDocumentTextResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetAppelACandidaturesDocumentTextResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/document/text', ...options });
    }
    
    public static updateAppelACandidaturesDocumentText<ThrowOnError extends boolean = false>(options: Options<UpdateAppelACandidaturesDocumentTextData, ThrowOnError>): RequestResult<UpdateAppelACandidaturesDocumentTextResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateAppelACandidaturesDocumentTextResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/appels-a-candidatures/v1/{appelId}/document/text',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static validateAppelACandidaturesDocument<ThrowOnError extends boolean = false>(options: Options<ValidateAppelACandidaturesDocumentData, ThrowOnError>): RequestResult<ValidateAppelACandidaturesDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ValidateAppelACandidaturesDocumentResponses, unknown, ThrowOnError>({ url: '/api/appels-a-candidatures/v1/{appelId}/document/validation', ...options });
    }
}

export class callsForApplications {
    public static listPublishedCallsForApplications<ThrowOnError extends boolean = false>(options?: Options<ListPublishedCallsForApplicationsData, ThrowOnError>): RequestResult<ListPublishedCallsForApplicationsResponses, ListPublishedCallsForApplicationsErrors, ThrowOnError> {
        return (options?.client ?? client).get<ListPublishedCallsForApplicationsResponses, ListPublishedCallsForApplicationsErrors, ThrowOnError>({
            security: [{ scheme: 'bearer', type: 'http' }],
            url: '/api/public/v1/calls-for-applications',
            ...options
        });
    }
    
    public static findPublishedCallForApplicationsDocument<ThrowOnError extends boolean = false>(options: Options<FindPublishedCallForApplicationsDocumentData, ThrowOnError>): RequestResult<FindPublishedCallForApplicationsDocumentResponses, FindPublishedCallForApplicationsDocumentErrors, ThrowOnError> {
        return (options.client ?? client).get<FindPublishedCallForApplicationsDocumentResponses, FindPublishedCallForApplicationsDocumentErrors, ThrowOnError>({
            security: [{ scheme: 'bearer', type: 'http' }],
            url: '/api/public/v1/calls-for-applications/{callId}/documents/{documentId}',
            ...options
        });
    }
}

export class applications {
    public static sendApplication<ThrowOnError extends boolean = false>(options: Options<SendApplicationData, ThrowOnError>): RequestResult<SendApplicationResponses, SendApplicationErrors, ThrowOnError> {
        return (options.client ?? client).put<SendApplicationResponses, SendApplicationErrors, ThrowOnError>({
            security: [{ scheme: 'bearer', type: 'http' }],
            url: '/api/public/v1/applications/{applicationId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static sendAttachment<ThrowOnError extends boolean = false>(options: Options<SendAttachmentData, ThrowOnError>): RequestResult<SendAttachmentResponses, SendAttachmentErrors, ThrowOnError> {
        return (options.client ?? client).put<SendAttachmentResponses, SendAttachmentErrors, ThrowOnError>({
            bodySerializer: null,
            security: [{ scheme: 'bearer', type: 'http' }],
            url: '/api/public/v1/attachments/{attachmentId}',
            ...options,
            headers: {
                'Content-Type': 'application/msword',
                ...options.headers
            }
        });
    }
}

export class administration {
    public static listUsers<ThrowOnError extends boolean = false>(options?: Options<ListUsersData, ThrowOnError>): RequestResult<ListUsersResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListUsersResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/users', ...options });
    }
    
    public static createUser<ThrowOnError extends boolean = false>(options: Options<CreateUserData, ThrowOnError>): RequestResult<CreateUserResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateUserResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/users',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static detailsUser<ThrowOnError extends boolean = false>(options: Options<DetailsUserData, ThrowOnError>): RequestResult<DetailsUserResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsUserResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/users/{userId}', ...options });
    }
    
    public static listRoles<ThrowOnError extends boolean = false>(options?: Options<ListRolesData, ThrowOnError>): RequestResult<ListRolesResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListRolesResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/roles', ...options });
    }
    
    public static listFonctionAuCsmHolders<ThrowOnError extends boolean = false>(options?: Options<ListFonctionAuCsmHoldersData, ThrowOnError>): RequestResult<ListFonctionAuCsmHoldersResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListFonctionAuCsmHoldersResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/fonction-au-csm-holders', ...options });
    }
    
    public static updateName<ThrowOnError extends boolean = false>(options: Options<UpdateNameData, ThrowOnError>): RequestResult<UpdateNameResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateNameResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/users/{userId}/name',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateEmail<ThrowOnError extends boolean = false>(options: Options<UpdateEmailData, ThrowOnError>): RequestResult<UpdateEmailResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateEmailResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/users/{userId}/email',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updatePassword<ThrowOnError extends boolean = false>(options: Options<UpdatePasswordData, ThrowOnError>): RequestResult<UpdatePasswordResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdatePasswordResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/users/{userId}/password',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateRole<ThrowOnError extends boolean = false>(options: Options<UpdateRoleData, ThrowOnError>): RequestResult<UpdateRoleResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateRoleResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/users/{userId}/role',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateTitre<ThrowOnError extends boolean = false>(options: Options<UpdateTitre2Data, ThrowOnError>): RequestResult<UpdateTitre2Responses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateTitre2Responses, unknown, ThrowOnError>({
            url: '/api/administration/v1/users/{userId}/titre',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateTitreDeDeport<ThrowOnError extends boolean = false>(options: Options<UpdateTitreDeDeportData, ThrowOnError>): RequestResult<UpdateTitreDeDeportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateTitreDeDeportResponses, unknown, ThrowOnError>({
            url: '/api/administration/v1/users/{userId}/titre-de-deport',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static demoteFromAdmin<ThrowOnError extends boolean = false>(options: Options<DemoteFromAdminData, ThrowOnError>): RequestResult<DemoteFromAdminResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DemoteFromAdminResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/users/{userId}/promotion', ...options });
    }
    
    public static promoteToAdmin<ThrowOnError extends boolean = false>(options: Options<PromoteToAdminData, ThrowOnError>): RequestResult<PromoteToAdminResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<PromoteToAdminResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/users/{userId}/promotion', ...options });
    }
    
    public static unmarkTechnicalAccount<ThrowOnError extends boolean = false>(options: Options<UnmarkTechnicalAccountData, ThrowOnError>): RequestResult<UnmarkTechnicalAccountResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<UnmarkTechnicalAccountResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/users/{userId}/technical-account', ...options });
    }
    
    public static markTechnicalAccount<ThrowOnError extends boolean = false>(options: Options<MarkTechnicalAccountData, ThrowOnError>): RequestResult<MarkTechnicalAccountResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<MarkTechnicalAccountResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/users/{userId}/technical-account', ...options });
    }
    
    public static reactivate<ThrowOnError extends boolean = false>(options: Options<ReactivateData, ThrowOnError>): RequestResult<ReactivateResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ReactivateResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/users/{userId}/deactivation', ...options });
    }
    
    public static deactivate<ThrowOnError extends boolean = false>(options: Options<DeactivateData, ThrowOnError>): RequestResult<DeactivateResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<DeactivateResponses, unknown, ThrowOnError>({ url: '/api/administration/v1/users/{userId}/deactivation', ...options });
    }
}

export class surveys {
    public static listSurveysAsExcel<ThrowOnError extends boolean = false>(options?: Options<ListSurveysAsExcelData, ThrowOnError>): RequestResult<ListSurveysAsExcelResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListSurveysAsExcelResponses, unknown, ThrowOnError>({ url: '/api/surveys/v1/answers.xlsx', ...options });
    }
    
    public static findSurvey<ThrowOnError extends boolean = false>(options?: Options<FindSurveyData, ThrowOnError>): RequestResult<FindSurveyResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<FindSurveyResponses, unknown, ThrowOnError>({ url: '/api/surveys/v1/mine', ...options });
    }
    
    public static answerSurvey<ThrowOnError extends boolean = false>(options: Options<AnswerSurveyData, ThrowOnError>): RequestResult<AnswerSurveyResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AnswerSurveyResponses, unknown, ThrowOnError>({
            url: '/api/surveys/v1/answer',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
}

export class help {
    public static detailHelpPage<ThrowOnError extends boolean = false>(options: Options<DetailHelpPageData, ThrowOnError>): RequestResult<DetailHelpPageResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailHelpPageResponses, unknown, ThrowOnError>({ url: '/api/help/v1/pages/{page}', ...options });
    }
    
    public static includeFilesInHelpPageContent<ThrowOnError extends boolean = false>(options: Options<IncludeFilesInHelpPageContentData, ThrowOnError>): RequestResult<IncludeFilesInHelpPageContentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<IncludeFilesInHelpPageContentResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/help/v1/pages/{page}/screenshots',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static writeHelpPageContent<ThrowOnError extends boolean = false>(options: Options<WriteHelpPageContentData, ThrowOnError>): RequestResult<WriteHelpPageContentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteHelpPageContentResponses, unknown, ThrowOnError>({
            url: '/api/help/v1/pages/{page}/content',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static detailReaderHelpPage<ThrowOnError extends boolean = false>(options?: Options<DetailReaderHelpPageData, ThrowOnError>): RequestResult<DetailReaderHelpPageResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<DetailReaderHelpPageResponses, unknown, ThrowOnError>({ url: '/api/help/v1/page', ...options });
    }
}

export class feedbacks {
    public static listFeedbacks<ThrowOnError extends boolean = false>(options?: Options<ListFeedbacksData, ThrowOnError>): RequestResult<ListFeedbacksResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListFeedbacksResponses, unknown, ThrowOnError>({ url: '/api/feedbacks/v1', ...options });
    }
    
    public static sendFeedback<ThrowOnError extends boolean = false>(options: Options<SendFeedbackData, ThrowOnError>): RequestResult<SendFeedbackResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<SendFeedbackResponses, unknown, ThrowOnError>({
            url: '/api/feedbacks/v1',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static changeFeedbackStatus<ThrowOnError extends boolean = false>(options: Options<ChangeFeedbackStatusData, ThrowOnError>): RequestResult<ChangeFeedbackStatusResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ChangeFeedbackStatusResponses, unknown, ThrowOnError>({
            url: '/api/feedbacks/v1/{feedbackId}/status',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
}

export class actionLogs {
    public static listActionLogs<ThrowOnError extends boolean = false>(options?: Options<ListActionLogsData, ThrowOnError>): RequestResult<ListActionLogsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListActionLogsResponses, unknown, ThrowOnError>({ url: '/api/action-logs/v1', ...options });
    }
    
    public static listActionLogFilters<ThrowOnError extends boolean = false>(options?: Options<ListActionLogFiltersData, ThrowOnError>): RequestResult<ListActionLogFiltersResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListActionLogFiltersResponses, unknown, ThrowOnError>({ url: '/api/action-logs/v1/filters', ...options });
    }
}
