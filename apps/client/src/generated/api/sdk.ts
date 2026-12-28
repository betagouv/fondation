/* oxlint-disable */
// this file is auto-generated
//
// Licensed under the Apache License, Version 2.0
//

import { client } from './client.ts';
import { type Client, type ClientMeta, formDataBodySerializer, type Options as Options2, type RequestResult, type TDataShape, urlSearchParamsBodySerializer } from './client/index.ts';
import type { AddCallForApplicationsAttachmentsData, AddCallForApplicationsAttachmentsResponses, AddMagistratPhoneNumberData, AddMagistratPhoneNumberResponses, AffectReportersData, AffectReportersResponses, AnswerSurveyData, AnswerSurveyResponses, ArchiveSessionData, ArchiveSessionResponses, AttachFilesData, AttachFilesResponses, AttachMemberCommentScreenshotsData, AttachMemberCommentScreenshotsResponses, AttachScreenshotsData, AttachScreenshotsResponses, AttachSummaryFilesData, AttachSummaryFilesResponses, AttachUnrecognisedMagistratEmailData, AttachUnrecognisedMagistratEmailResponses, AuthenticateApiClientData, AuthenticateApiClientErrors, AuthenticateApiClientResponses, AutoAffectationData, AutoAffectationResponses, CallbackData, CallbackResponses, ChangeCallForApplicationsDocumentRecipientsData, ChangeCallForApplicationsDocumentRecipientsResponses, ChangeFeedbackStatusData, ChangeFeedbackStatusResponses, ChangePasswordData, ChangePasswordResponses, CountNominationFilesByStatusData, CountNominationFilesByStatusResponses, CountSessionAuditionsData, CountSessionAuditionsResponses, CountSessionObservationsData, CountSessionObservationsResponses, CountUnaffectedNominationFilesData, CountUnaffectedNominationFilesResponses, CountUsersNewSessionsData, CountUsersNewSessionsResponses, CreateApiClientData, CreateApiClientResponses, CreateCallForApplicationsData, CreateCallForApplicationsResponses, CreateJusticeContactData, CreateJusticeContactResponses, CreateJusticePresentationPlanData, CreateJusticePresentationPlanResponses, CreateNominationFileAttachmentUrlData, CreateNominationFileAttachmentUrlResponses, CreateNominationSessionAttachmentUrlData, CreateNominationSessionAttachmentUrlResponses, CreateObservationData, CreateObservationResponses, CreateObservationsData, CreateObservationsResponses, CreateOfficialReportData, CreateOfficialReportResponses, CreateOrdreDuJourData, CreateOrdreDuJourResponses, CreateSessionFromLodamData, CreateSessionFromLodamResponses, CreateSummaryData, CreateSummaryResponses, CreateUserData, CreateUserResponses, DeactivateData, DeactivateResponses, DeclarePositionVacancyData, DeclarePositionVacancyResponses, DefineNominationFileOutcomeData, DefineNominationFileOutcomeResponses, DefineNominationFilesOutcomeData, DefineNominationFilesOutcomeResponses, DeleteCallForApplicationsData, DeleteCallForApplicationsDocumentData, DeleteCallForApplicationsDocumentResponses, DeleteCallForApplicationsResponses, DeleteJusticePresentationPlanData, DeleteJusticePresentationPlanResponses, DeleteMagistratPhoneNumberData, DeleteMagistratPhoneNumberResponses, DeleteNominationSessionData, DeleteNominationSessionResponses, DeleteObservationData, DeleteObservationResponses, DeleteOfficialReportData, DeleteOfficialReportFileNoteData, DeleteOfficialReportFileNoteResponses, DeleteOfficialReportResponses, DeleteOrdreDuJourData, DeleteOrdreDuJourResponses, DemoteFromAdminData, DemoteFromAdminResponses, DetachAttachmentData, DetachAttachmentResponses, DetachMagistratEmailData, DetachMagistratEmailResponses, DetachSummaryFilesData, DetachSummaryFilesResponses, DetailAffectationHistoryData, DetailAffectationHistoryResponses, DetailHelpPageData, DetailHelpPageResponses, DetailLastSessionAuditionsPublicationData, DetailLastSessionAuditionsPublicationResponses, DetailMagistratData, DetailMagistratResponses, DetailNominationFileAuditionHistoryData, DetailNominationFileAuditionHistoryResponses, DetailNominationFileData, DetailNominationFileResponses, DetailReaderHelpPageData, DetailReaderHelpPageResponses, DetailReportData, DetailReportResponses, DetailSessionCommentData, DetailSessionCommentResponses, DetailsJobData, DetailsJobResponses, DetailsJusticePresentationPlanPdfDocumentData, DetailsJusticePresentationPlanPdfDocumentResponses, DetailsMemberData, DetailsMemberResponses, DetailsNominationSessionData, DetailsNominationSessionResponses, DetailsOfficialReportData, DetailsOfficialReportDocumentData, DetailsOfficialReportDocumentResponses, DetailsOfficialReportResponses, DetailsOrdreDuJourDocumentBlocksData, DetailsOrdreDuJourDocumentBlocksResponses, DetailsOrdreDuJourFilesData, DetailsOrdreDuJourFilesResponses, DetailsOrdreDuJourMetadataData, DetailsOrdreDuJourMetadataResponses, DetailsPresentationPlanMetadataData, DetailsPresentationPlanMetadataResponses, DetailsSessionOfficialReportData, DetailsSessionOfficialReportResponses, DetailsSessionOrdreDuJourData, DetailsSessionOrdreDuJourResponses, DetailSummaryData, DetailSummaryResponses, DetailsUserData, DetailsUserResponses, DiscardOfficialReportDraftData, DiscardOfficialReportDraftResponses, DiscardOrdreDuJourDraftData, DiscardOrdreDuJourDraftResponses, DismissUnrecognisedMagistratEmailData, DismissUnrecognisedMagistratEmailResponses, EditOfficialReportConclusionData, EditOfficialReportConclusionResponses, EditOfficialReportFileNoteData, EditOfficialReportFileNoteResponses, EditOfficialReportIntroData, EditOfficialReportIntroResponses, EditOfficialReportSectionIntroData, EditOfficialReportSectionIntroResponses, EditOfficialReportSectionTitleData, EditOfficialReportSectionTitleResponses, EditOrdreDuJourFileBlockData, EditOrdreDuJourFileBlockResponses, EndApiClientSecretRotationData, EndApiClientSecretRotationResponses, ExcludeJurisdictionsData, ExcludeJurisdictionsResponses, ExcludeMagistratsData, ExcludeMagistratsResponses, FindApplicationAttachmentData, FindApplicationAttachmentResponses, FindApplicationData, FindApplicationResponses, FindCallForApplicationsData, FindCallForApplicationsDocumentData, FindCallForApplicationsDocumentHtmlData, FindCallForApplicationsDocumentHtmlResponses, FindCallForApplicationsDocumentResponses, FindCallForApplicationsFormData, FindCallForApplicationsFormResponses, FindCallForApplicationsResponses, FindCourtCommentData, FindCourtCommentResponses, FindDocsMembersData, FindDocsMembersResponses, FindMagistratStatusData, FindMagistratStatusErrors, FindMagistratStatusResponses, FindNewsScreenshotData, FindNewsScreenshotResponses, FindOrdreDuJourNominationFilesData, FindOrdreDuJourNominationFilesResponses, FindPositionCommentData, FindPositionCommentResponses, FindPositionVacancyData, FindPositionVacancyResponses, FindPriorFollowUpsData, FindPriorFollowUpsResponses, FindPublishedCallForApplicationsDocumentData, FindPublishedCallForApplicationsDocumentErrors, FindPublishedCallForApplicationsDocumentResponses, FindSessionDocsData, FindSessionDocsResponses, FindSurveyData, FindSurveyResponses, FollowUpOnObservationData, FollowUpOnObservationResponses, FollowUpOnObservationsData, FollowUpOnObservationsResponses, GenerateAttachmentPublicUrlData, GenerateAttachmentPublicUrlResponses, GenerateCallForApplicationsDocumentData, GenerateCallForApplicationsDocumentResponses, GenerateOfficialReportHtmlData, GenerateOfficialReportHtmlResponses, GenerateOfficialReportPdfData, GenerateOfficialReportPdfResponses, GenerateOrdreDuJourHtmlData, GenerateOrdreDuJourHtmlResponses, GenerateOrdreDuJourPdfData, GenerateOrdreDuJourPdfResponses, GeneratePresentationPlanHtmlData, GeneratePresentationPlanHtmlResponses, GetAttachmentUrlData, GetAttachmentUrlResponses, GetFileByFileUrlData, GetFileByFileUrlResponses, GetLolfiMagistratUrlData, GetLolfiMagistratUrlResponses, GetObservationDetailsData, GetObservationDetailsResponses, GetObservationFileUrlData, GetObservationFileUrlResponses, HideNominationFileAlertData, HideNominationFileAlertResponses, IdentifyMagistratData, IdentifyMagistratErrors, IdentifyMagistratResponses, ImpersonateData, ImpersonateResponses, IncludeFilesInContentData, IncludeFilesInContentResponses, IncludeFilesInHelpPageContentData, IncludeFilesInHelpPageContentResponses, IngestLolfiArchiveData, IngestLolfiArchiveResponses, IntrospectSessionData, IntrospectSessionResponses, IsSessionReadyForDocGenerationData, IsSessionReadyForDocGenerationResponses, ListActionLogFiltersData, ListActionLogFiltersResponses, ListActionLogsData, ListActionLogsResponses, ListApiClientChangesData, ListApiClientChangesResponses, ListApiClientsData, ListApiClientsResponses, ListApplicationsAsExcelData, ListApplicationsAsExcelResponses, ListApplicationsData, ListApplicationsResponses, ListArchivedSessionsData, ListArchivedSessionsResponses, ListCallForApplicationsAttachmentsData, ListCallForApplicationsAttachmentsResponses, ListCallForApplicationsPostsData, ListCallForApplicationsPostsResponses, ListCallsForApplicationsData, ListCallsForApplicationsResponses, ListCourtOfAppealFirstPresidentsData, ListCourtOfAppealFirstPresidentsResponses, ListCourtOfCassationHoldersData, ListCourtOfCassationHoldersResponses, ListCourtOfCassationPoolApplicationsAsExcelData, ListCourtOfCassationPoolApplicationsAsExcelResponses, ListCourtOfCassationPoolApplicationsData, ListCourtOfCassationPoolApplicationsResponses, ListCourtPoolApplicationsAsExcelData, ListCourtPoolApplicationsAsExcelResponses, ListCourtPoolApplicationsData, ListCourtPoolApplicationsResponses, ListCurrentlyAffectedReportersData, ListCurrentlyAffectedReportersResponses, ListFeedbacksData, ListFeedbacksResponses, ListFollowedUpObservationsAsExcelData, ListFollowedUpObservationsAsExcelResponses, ListFollowedUpObservationsData, ListFollowedUpObservationSessionYearsData, ListFollowedUpObservationSessionYearsResponses, ListFollowedUpObservationsResponses, ListFonctionAuCsmHoldersData, ListFonctionAuCsmHoldersResponses, ListJobsData, ListJobsResponses, ListJudicialCourtPresidentsData, ListJudicialCourtPresidentsResponses, ListMagistratEmailsData, ListMagistratEmailsResponses, ListMagistratNominationFilesData, ListMagistratNominationFilesResponses, ListMagistratObservationsData, ListMagistratObservationsResponses, ListMagistratPhoneNumbersData, ListMagistratPhoneNumbersResponses, ListMembersData, ListMemberSessionReportsData, ListMemberSessionReportsResponses, ListMemberSessionsData, ListMemberSessionsResponses, ListMembersResponses, ListMissingEvaluationsAsExcelData, ListMissingEvaluationsAsExcelResponses, ListNewsEditionsData, ListNewsEditionsResponses, ListNominationFileAttachmentsData, ListNominationFileAttachmentsResponses, ListNominationFilesAsExcelData, ListNominationFilesAsExcelResponses, ListNominationFilesData, ListNominationFilesResponses, ListNominationSessionAttachmentsData, ListNominationSessionAttachmentsResponses, ListNonPresentedPlansData, ListNonPresentedPlansResponses, ListObservationsAttachmentsData, ListObservationsAttachmentsResponses, ListObservationsData, ListObservationsResponses, ListObservedNominationFilesData, ListObservedNominationFilesResponses, ListOpenIdProvidersData, ListOpenIdProvidersResponses, ListOrdresDuJourForNewOfficialReportData, ListOrdresDuJourForNewOfficialReportResponses, ListPresentationPlanOrdresDuJourData, ListPresentationPlanOrdresDuJourResponses, ListPresentedPlansData, ListPresentedPlansResponses, ListPublishedCallsForApplicationsData, ListPublishedCallsForApplicationsErrors, ListPublishedCallsForApplicationsResponses, ListRolesData, ListRolesResponses, ListSecretairesDeSeanceData, ListSecretairesDeSeanceResponses, ListSessionAuditionsAsExcelData, ListSessionAuditionsAsExcelResponses, ListSessionAuditionsData, ListSessionAuditionsResponses, ListSessionObservationsData, ListSessionObservationsResponses, ListSessionsOfTypeGardeDesSceauxData, ListSessionsOfTypeGardeDesSceauxResponses, ListSummaryReadersData, ListSummaryReadersResponses, ListSurveysAsExcelData, ListSurveysAsExcelResponses, ListUnrecognisedMagistratEmailsData, ListUnrecognisedMagistratEmailsResponses, ListUsersData, ListUsersResponses, LoginData, LoginResponses, LogoutData, LogoutResponses, MarkTechnicalAccountData, MarkTechnicalAccountResponses, OpenCallForApplicationsAttachmentData, OpenCallForApplicationsAttachmentResponses, OpenPositionVacancyAttachmentData, OpenPositionVacancyAttachmentResponses, PrepareOpenIdRequestData, PrepareOpenIdRequestResponses, PresentPlanData, PresentPlanResponses, PromoteToAdminData, PromoteToAdminResponses, PublishCallForApplicationsData, PublishCallForApplicationsResponses, PublishNominationSessionAffectationsVersionData, PublishNominationSessionAffectationsVersionResponses, PublishSessionAuditionsData, PublishSessionAuditionsResponses, ReactivateData, ReactivateResponses, ReadNewsData, ReadNewsResponses, RecuseMembersData, RecuseMembersResponses, RecuseNominationFilesMembersData, RecuseNominationFilesMembersResponses, RemoveCallForApplicationsAttachmentData, RemoveCallForApplicationsAttachmentResponses, RemoveCallForApplicationsSignedDocumentData, RemoveCallForApplicationsSignedDocumentResponses, RemoveNominationFileAttachmentData, RemoveNominationFileAttachmentResponses, RemovePositionVacancyAttachmentData, RemovePositionVacancyAttachmentResponses, RemoveSessionAttachmentData, RemoveSessionAttachmentResponses, RenameCallForApplicationsAttachmentData, RenameCallForApplicationsAttachmentResponses, RenameNominationFileAttachmentData, RenameNominationFileAttachmentResponses, RenameObservationFileData, RenameObservationFileResponses, RenamePositionVacancyAttachmentData, RenamePositionVacancyAttachmentResponses, RenameSessionAttachmentData, RenameSessionAttachmentResponses, RenameSummaryAttachmentData, RenameSummaryAttachmentResponses, ResetCallForApplicationsDocumentTextData, ResetCallForApplicationsDocumentTextResponses, ResetOfficialReportConclusionData, ResetOfficialReportConclusionResponses, ResetOfficialReportFileData, ResetOfficialReportFileNoteData, ResetOfficialReportFileNoteResponses, ResetOfficialReportFileResponses, ResetOfficialReportIntroData, ResetOfficialReportIntroResponses, ResetOfficialReportSectionIntroData, ResetOfficialReportSectionIntroResponses, ResetOfficialReportSectionTitleData, ResetOfficialReportSectionTitleResponses, ResetOrdreDuJourFileBlockData, ResetOrdreDuJourFileBlockResponses, ResetPresentationPlanDocumentData, ResetPresentationPlanDocumentResponses, RestoreProfiledPostData, RestoreProfiledPostResponses, RevokeApiClientData, RevokeApiClientResponses, RotateApiClientSecretData, RotateApiClientSecretResponses, ScheduleObservantAuditionData, ScheduleObservantAuditionResponses, SearchData, SearchJusticeContactData, SearchJusticeContactResponses, SearchMagistratsData, SearchMagistratsResponses, SearchNominationFileMembersReportData, SearchNominationFileMembersReportResponses, SearchResponses, SendApplicationData, SendApplicationErrors, SendApplicationResponses, SendAttachmentData, SendAttachmentErrors, SendAttachmentResponses, SendFeedbackData, SendFeedbackResponses, UnmarkTechnicalAccountData, UnmarkTechnicalAccountResponses, UnPresentPlanData, UnPresentPlanResponses, UpdateApiClientData, UpdateApiClientResponses, UpdateCallForApplicationsData, UpdateCallForApplicationsDocumentData, UpdateCallForApplicationsDocumentResponses, UpdateCallForApplicationsDocumentTextData, UpdateCallForApplicationsDocumentTextResponses, UpdateCallForApplicationsResponses, UpdateEmailData, UpdateEmailResponses, UpdateJusticePresentationPlanData, UpdateJusticePresentationPlanResponses, UpdateMagistratPhoneNumberData, UpdateMagistratPhoneNumberResponses, UpdateNameData, UpdateNameResponses, UpdateNominationFileAuditionDateData, UpdateNominationFileAuditionDateResponses, UpdateNominationFileAuditionRequestData, UpdateNominationFileAuditionRequestResponses, UpdateNominationFileCommentData, UpdateNominationFileCommentResponses, UpdateNominationFileMissingEvaluationCommentData, UpdateNominationFileMissingEvaluationCommentResponses, UpdateNominationFileMissingEvaluationData, UpdateNominationFileMissingEvaluationResponses, UpdateNominationFilesPrioritiesData, UpdateNominationFilesPrioritiesResponses, UpdateNominationSessionData, UpdateNominationSessionResponses, UpdateObservationBlockTrackingData, UpdateObservationBlockTrackingResponses, UpdateObservationData, UpdateObservationResponses, UpdateOfficialReportData, UpdateOfficialReportResponses, UpdateOrdreDuJourFilesData, UpdateOrdreDuJourFilesResponses, UpdateOrdreDuJourMetadataData, UpdateOrdreDuJourMetadataResponses, UpdatePasswordData, UpdatePasswordResponses, UpdatePresentationPlanHtmlData, UpdatePresentationPlanHtmlResponses, UpdateReportData, UpdateReportResponses, UpdateReportRuleValidationData, UpdateReportRuleValidationResponses, UpdateRoleData, UpdateRoleResponses, UpdateSessionObserversData, UpdateSessionObserversResponses, UpdateSummaryReadersListData, UpdateSummaryReadersListResponses, UpdateTitre2Data, UpdateTitre2Responses, UpdateTitreData, UpdateTitreDeDeport2Data, UpdateTitreDeDeport2Responses, UpdateTitreDeDeportData, UpdateTitreDeDeportResponses, UpdateTitreResponses, UploadNominationFileAttachmentsData, UploadNominationFileAttachmentsResponses, UploadSessionAttachmentsData, UploadSessionAttachmentsResponses, ValidateCallForApplicationsDocumentData, ValidateCallForApplicationsDocumentResponses, ValidateOfficialReportData, ValidateOfficialReportResponses, ValidateOrdreDuJourData, ValidateOrdreDuJourResponses, ValidatePresentationPlanData, ValidatePresentationPlanResponses, ValidateSessionData, ValidateSessionResponses, WithdrawPositionVacancyData, WithdrawPositionVacancyResponses, WithdrawProfiledPostData, WithdrawProfiledPostResponses, WriteCourtCommentData, WriteCourtCommentResponses, WriteHelpPageContentData, WriteHelpPageContentResponses, WriteMemberCommentData, WriteMemberCommentResponses, WriteNominationFileMemberMemoData, WriteNominationFileMemberMemoResponses, WritePositionCommentData, WritePositionCommentResponses, WriteSessionCommentData, WriteSessionCommentResponses, WriteSummaryData, WriteSummaryResponses } from './types.ts';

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

export class members {
    public static listMemberSessionReports<ThrowOnError extends boolean = false>(options: Options<ListMemberSessionReportsData, ThrowOnError>): RequestResult<ListMemberSessionReportsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMemberSessionReportsResponses, unknown, ThrowOnError>({ url: '/api/members/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/reports', ...options });
    }
    
    public static searchNominationFileMembersReport<ThrowOnError extends boolean = false>(options: Options<SearchNominationFileMembersReportData, ThrowOnError>): RequestResult<SearchNominationFileMembersReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<SearchNominationFileMembersReportResponses, unknown, ThrowOnError>({ url: '/api/members/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/files/{nominationFileId}/reports', ...options });
    }
    
    public static listMemberSessions<ThrowOnError extends boolean = false>(options: Options<ListMemberSessionsData, ThrowOnError>): RequestResult<ListMemberSessionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListMemberSessionsResponses, unknown, ThrowOnError>({ url: '/api/members/v1/{userId}/sessions/transparence/garde-des-sceaux', ...options });
    }
    
    public static writeNominationFileMemberMemo<ThrowOnError extends boolean = false>(options: Options<WriteNominationFileMemberMemoData, ThrowOnError>): RequestResult<WriteNominationFileMemberMemoResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteNominationFileMemberMemoResponses, unknown, ThrowOnError>({
            url: '/api/members/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/files/{nominationFileId}/memo',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listMembers<ThrowOnError extends boolean = false>(options?: Options<ListMembersData, ThrowOnError>): RequestResult<ListMembersResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListMembersResponses, unknown, ThrowOnError>({ url: '/api/members/v1', ...options });
    }
    
    public static detailsMember<ThrowOnError extends boolean = false>(options: Options<DetailsMemberData, ThrowOnError>): RequestResult<DetailsMemberResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsMemberResponses, unknown, ThrowOnError>({ url: '/api/members/v1/{userId}', ...options });
    }
    
    public static excludeJurisdictions<ThrowOnError extends boolean = false>(options: Options<ExcludeJurisdictionsData, ThrowOnError>): RequestResult<ExcludeJurisdictionsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ExcludeJurisdictionsResponses, unknown, ThrowOnError>({
            url: '/api/members/v1/{userId}/excluded-jurisdictions',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static excludeMagistrats<ThrowOnError extends boolean = false>(options: Options<ExcludeMagistratsData, ThrowOnError>): RequestResult<ExcludeMagistratsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ExcludeMagistratsResponses, unknown, ThrowOnError>({
            url: '/api/members/v1/{userId}/excluded-magistrats',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateTitre<ThrowOnError extends boolean = false>(options: Options<UpdateTitreData, ThrowOnError>): RequestResult<UpdateTitreResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateTitreResponses, unknown, ThrowOnError>({
            url: '/api/members/v1/{userId}/titre',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateTitreDeDeport<ThrowOnError extends boolean = false>(options: Options<UpdateTitreDeDeport2Data, ThrowOnError>): RequestResult<UpdateTitreDeDeport2Responses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateTitreDeDeport2Responses, unknown, ThrowOnError>({
            url: '/api/members/v1/{userId}/titre-de-deport',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
}

export class reports {
    public static attachFiles<ThrowOnError extends boolean = false>(options: Options<AttachFilesData, ThrowOnError>): RequestResult<AttachFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachFilesResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/reports/v2/{reportId}/files',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static detachAttachment<ThrowOnError extends boolean = false>(options: Options<DetachAttachmentData, ThrowOnError>): RequestResult<DetachAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DetachAttachmentResponses, unknown, ThrowOnError>({ url: '/api/reports/v2/{reportId}/files/{fileId}', ...options });
    }
    
    public static attachScreenshots<ThrowOnError extends boolean = false>(options: Options<AttachScreenshotsData, ThrowOnError>): RequestResult<AttachScreenshotsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachScreenshotsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/reports/v2/{reportId}/screenshots',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static getAttachmentUrl<ThrowOnError extends boolean = false>(options: Options<GetAttachmentUrlData, ThrowOnError>): RequestResult<GetAttachmentUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GetAttachmentUrlResponses, unknown, ThrowOnError>({ url: '/api/reports/v2/{reportId}/files/{fileId}/url', ...options });
    }
    
    public static detailReport<ThrowOnError extends boolean = false>(options: Options<DetailReportData, ThrowOnError>): RequestResult<DetailReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailReportResponses, unknown, ThrowOnError>({ url: '/api/reports/v2/{reportId}', ...options });
    }
    
    public static updateReport<ThrowOnError extends boolean = false>(options: Options<UpdateReportData, ThrowOnError>): RequestResult<UpdateReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<UpdateReportResponses, unknown, ThrowOnError>({
            url: '/api/reports/v2/{reportId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateReportRuleValidation<ThrowOnError extends boolean = false>(options: Options<UpdateReportRuleValidationData, ThrowOnError>): RequestResult<UpdateReportRuleValidationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateReportRuleValidationResponses, unknown, ThrowOnError>({
            url: '/api/reports/v2/{reportId}/rules/{ruleId}',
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
    
    public static affectReporters<ThrowOnError extends boolean = false>(options: Options<AffectReportersData, ThrowOnError>): RequestResult<AffectReportersResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AffectReportersResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/reporters',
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
        return (options.client ?? client).get<DetailAffectationHistoryResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/reporters/versions/history', ...options });
    }
    
    public static countUnaffectedNominationFiles<ThrowOnError extends boolean = false>(options: Options<CountUnaffectedNominationFilesData, ThrowOnError>): RequestResult<CountUnaffectedNominationFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CountUnaffectedNominationFilesResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/reporters/versions/last/unaffected-count', ...options });
    }
    
    public static countNominationFilesByStatus<ThrowOnError extends boolean = false>(options: Options<CountNominationFilesByStatusData, ThrowOnError>): RequestResult<CountNominationFilesByStatusResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<CountNominationFilesByStatusResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/status-counts', ...options });
    }
    
    public static listCurrentlyAffectedReporters<ThrowOnError extends boolean = false>(options: Options<ListCurrentlyAffectedReportersData, ThrowOnError>): RequestResult<ListCurrentlyAffectedReportersResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCurrentlyAffectedReportersResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/reporters/versions/last/members', ...options });
    }
    
    public static publishNominationSessionAffectationsVersion<ThrowOnError extends boolean = false>(options: Options<PublishNominationSessionAffectationsVersionData, ThrowOnError>): RequestResult<PublishNominationSessionAffectationsVersionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<PublishNominationSessionAffectationsVersionResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/reporters/versions', ...options });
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
    
    public static recuseMembers<ThrowOnError extends boolean = false>(options: Options<RecuseMembersData, ThrowOnError>): RequestResult<RecuseMembersResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<RecuseMembersResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/recused-members',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static recuseNominationFilesMembers<ThrowOnError extends boolean = false>(options: Options<RecuseNominationFilesMembersData, ThrowOnError>): RequestResult<RecuseNominationFilesMembersResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<RecuseNominationFilesMembersResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/recused-members',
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

export class summaries {
    public static detailSummary<ThrowOnError extends boolean = false>(options: Options<DetailSummaryData, ThrowOnError>): RequestResult<DetailSummaryResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailSummaryResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary', ...options });
    }
    
    public static createSummary<ThrowOnError extends boolean = false>(options: Options<CreateSummaryData, ThrowOnError>): RequestResult<CreateSummaryResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateSummaryResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary', ...options });
    }
    
    public static detachSummaryFiles<ThrowOnError extends boolean = false>(options: Options<DetachSummaryFilesData, ThrowOnError>): RequestResult<DetachSummaryFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DetachSummaryFilesResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary/attachments', ...options });
    }
    
    public static attachSummaryFiles<ThrowOnError extends boolean = false>(options: Options<AttachSummaryFilesData, ThrowOnError>): RequestResult<AttachSummaryFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachSummaryFilesResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary/attachments',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static renameSummaryAttachment<ThrowOnError extends boolean = false>(options: Options<RenameSummaryAttachmentData, ThrowOnError>): RequestResult<RenameSummaryAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenameSummaryAttachmentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary/attachments/{fileId}',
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
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary/screenshots',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static writeSummary<ThrowOnError extends boolean = false>(options: Options<WriteSummaryData, ThrowOnError>): RequestResult<WriteSummaryResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteSummaryResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary/content',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listSummaryReaders<ThrowOnError extends boolean = false>(options: Options<ListSummaryReadersData, ThrowOnError>): RequestResult<ListSummaryReadersResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListSummaryReadersResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary/readers', ...options });
    }
    
    public static updateSummaryReadersList<ThrowOnError extends boolean = false>(options: Options<UpdateSummaryReadersListData, ThrowOnError>): RequestResult<UpdateSummaryReadersListResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateSummaryReadersListResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary/readers',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static generateAttachmentPublicUrl<ThrowOnError extends boolean = false>(options: Options<GenerateAttachmentPublicUrlData, ThrowOnError>): RequestResult<GenerateAttachmentPublicUrlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateAttachmentPublicUrlResponses, unknown, ThrowOnError>({ url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/summary/attachments/{fileId}/url', ...options });
    }
}

export class jurisdictions {
    public static search<ThrowOnError extends boolean = false>(options?: Options<SearchData, ThrowOnError>): RequestResult<SearchResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<SearchResponses, unknown, ThrowOnError>({ url: '/api/jurisdictions/v1', ...options });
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
    
    public static searchJusticeContact<ThrowOnError extends boolean = false>(options?: Options<SearchJusticeContactData, ThrowOnError>): RequestResult<SearchJusticeContactResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<SearchJusticeContactResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/justice-contacts', ...options });
    }
    
    public static createJusticeContact<ThrowOnError extends boolean = false>(options: Options<CreateJusticeContactData, ThrowOnError>): RequestResult<CreateJusticeContactResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateJusticeContactResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/justice-contacts',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findDocsMembers<ThrowOnError extends boolean = false>(options: Options<FindDocsMembersData, ThrowOnError>): RequestResult<FindDocsMembersResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindDocsMembersResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/members', ...options });
    }
    
    public static findSessionDocs<ThrowOnError extends boolean = false>(options: Options<FindSessionDocsData, ThrowOnError>): RequestResult<FindSessionDocsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindSessionDocsResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/docs', ...options });
    }
    
    public static isSessionReadyForDocGeneration<ThrowOnError extends boolean = false>(options: Options<IsSessionReadyForDocGenerationData, ThrowOnError>): RequestResult<IsSessionReadyForDocGenerationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<IsSessionReadyForDocGenerationResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/readiness', ...options });
    }
    
    public static findOrdreDuJourNominationFiles<ThrowOnError extends boolean = false>(options: Options<FindOrdreDuJourNominationFilesData, ThrowOnError>): RequestResult<FindOrdreDuJourNominationFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindOrdreDuJourNominationFilesResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/files', ...options });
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
    
    public static detailsOrdreDuJourFiles<ThrowOnError extends boolean = false>(options: Options<DetailsOrdreDuJourFilesData, ThrowOnError>): RequestResult<DetailsOrdreDuJourFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsOrdreDuJourFilesResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/files', ...options });
    }
    
    public static updateOrdreDuJourFiles<ThrowOnError extends boolean = false>(options: Options<UpdateOrdreDuJourFilesData, ThrowOnError>): RequestResult<UpdateOrdreDuJourFilesResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateOrdreDuJourFilesResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/files',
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
    
    public static resetOrdreDuJourFileBlock<ThrowOnError extends boolean = false>(options: Options<ResetOrdreDuJourFileBlockData, ThrowOnError>): RequestResult<ResetOrdreDuJourFileBlockResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetOrdreDuJourFileBlockResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/blocks/files/{nominationFileId}', ...options });
    }
    
    public static editOrdreDuJourFileBlock<ThrowOnError extends boolean = false>(options: Options<EditOrdreDuJourFileBlockData, ThrowOnError>): RequestResult<EditOrdreDuJourFileBlockResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditOrdreDuJourFileBlockResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/blocks/files/{nominationFileId}',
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
    
    public static detailsSessionOfficialReport<ThrowOnError extends boolean = false>(options: Options<DetailsSessionOfficialReportData, ThrowOnError>): RequestResult<DetailsSessionOfficialReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsSessionOfficialReportResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/official-reports/{officialReportId}', ...options });
    }
    
    public static createOfficialReport<ThrowOnError extends boolean = false>(options: Options<CreateOfficialReportData, ThrowOnError>): RequestResult<CreateOfficialReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateOfficialReportResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/sessions/{sessionId}/official-reports',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listOrdresDuJourForNewOfficialReport<ThrowOnError extends boolean = false>(options: Options<ListOrdresDuJourForNewOfficialReportData, ThrowOnError>): RequestResult<ListOrdresDuJourForNewOfficialReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListOrdresDuJourForNewOfficialReportResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/sessions/{sessionId}/new-official-reports/ordres-du-jour', ...options });
    }
    
    public static generateOfficialReportHtml<ThrowOnError extends boolean = false>(options: Options<GenerateOfficialReportHtmlData, ThrowOnError>): RequestResult<GenerateOfficialReportHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateOfficialReportHtmlResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}.html', ...options });
    }
    
    public static generateOfficialReportPdf<ThrowOnError extends boolean = false>(options: Options<GenerateOfficialReportPdfData, ThrowOnError>): RequestResult<GenerateOfficialReportPdfResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GenerateOfficialReportPdfResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}.pdf', ...options });
    }
    
    public static deleteOfficialReport<ThrowOnError extends boolean = false>(options: Options<DeleteOfficialReportData, ThrowOnError>): RequestResult<DeleteOfficialReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteOfficialReportResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}', ...options });
    }
    
    public static detailsOfficialReport<ThrowOnError extends boolean = false>(options: Options<DetailsOfficialReportData, ThrowOnError>): RequestResult<DetailsOfficialReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsOfficialReportResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}', ...options });
    }
    
    public static updateOfficialReport<ThrowOnError extends boolean = false>(options: Options<UpdateOfficialReportData, ThrowOnError>): RequestResult<UpdateOfficialReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateOfficialReportResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/official-reports/{officialReportId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static validateOfficialReport<ThrowOnError extends boolean = false>(options: Options<ValidateOfficialReportData, ThrowOnError>): RequestResult<ValidateOfficialReportResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ValidateOfficialReportResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/validation', ...options });
    }
    
    public static discardOfficialReportDraft<ThrowOnError extends boolean = false>(options: Options<DiscardOfficialReportDraftData, ThrowOnError>): RequestResult<DiscardOfficialReportDraftResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DiscardOfficialReportDraftResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/draft', ...options });
    }
    
    public static detailsOfficialReportDocument<ThrowOnError extends boolean = false>(options: Options<DetailsOfficialReportDocumentData, ThrowOnError>): RequestResult<DetailsOfficialReportDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsOfficialReportDocumentResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/blocks', ...options });
    }
    
    public static resetOfficialReportIntro<ThrowOnError extends boolean = false>(options: Options<ResetOfficialReportIntroData, ThrowOnError>): RequestResult<ResetOfficialReportIntroResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetOfficialReportIntroResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/blocks/intro', ...options });
    }
    
    public static editOfficialReportIntro<ThrowOnError extends boolean = false>(options: Options<EditOfficialReportIntroData, ThrowOnError>): RequestResult<EditOfficialReportIntroResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditOfficialReportIntroResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/official-reports/{officialReportId}/blocks/intro',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetOfficialReportConclusion<ThrowOnError extends boolean = false>(options: Options<ResetOfficialReportConclusionData, ThrowOnError>): RequestResult<ResetOfficialReportConclusionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetOfficialReportConclusionResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/blocks/conclusion', ...options });
    }
    
    public static editOfficialReportConclusion<ThrowOnError extends boolean = false>(options: Options<EditOfficialReportConclusionData, ThrowOnError>): RequestResult<EditOfficialReportConclusionResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditOfficialReportConclusionResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/official-reports/{officialReportId}/blocks/conclusion',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetOfficialReportSectionTitle<ThrowOnError extends boolean = false>(options: Options<ResetOfficialReportSectionTitleData, ThrowOnError>): RequestResult<ResetOfficialReportSectionTitleResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetOfficialReportSectionTitleResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/blocks/{outcome}/title', ...options });
    }
    
    public static editOfficialReportSectionTitle<ThrowOnError extends boolean = false>(options: Options<EditOfficialReportSectionTitleData, ThrowOnError>): RequestResult<EditOfficialReportSectionTitleResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditOfficialReportSectionTitleResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/official-reports/{officialReportId}/blocks/{outcome}/title',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetOfficialReportSectionIntro<ThrowOnError extends boolean = false>(options: Options<ResetOfficialReportSectionIntroData, ThrowOnError>): RequestResult<ResetOfficialReportSectionIntroResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetOfficialReportSectionIntroResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/blocks/{outcome}/intro', ...options });
    }
    
    public static editOfficialReportSectionIntro<ThrowOnError extends boolean = false>(options: Options<EditOfficialReportSectionIntroData, ThrowOnError>): RequestResult<EditOfficialReportSectionIntroResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditOfficialReportSectionIntroResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/official-reports/{officialReportId}/blocks/{outcome}/intro',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetOfficialReportFile<ThrowOnError extends boolean = false>(options: Options<ResetOfficialReportFileData, ThrowOnError>): RequestResult<ResetOfficialReportFileResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetOfficialReportFileResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/blocks/files/{nominationFileId}', ...options });
    }
    
    public static deleteOfficialReportFileNote<ThrowOnError extends boolean = false>(options: Options<DeleteOfficialReportFileNoteData, ThrowOnError>): RequestResult<DeleteOfficialReportFileNoteResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteOfficialReportFileNoteResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/blocks/files/{nominationFileId}/note', ...options });
    }
    
    public static editOfficialReportFileNote<ThrowOnError extends boolean = false>(options: Options<EditOfficialReportFileNoteData, ThrowOnError>): RequestResult<EditOfficialReportFileNoteResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<EditOfficialReportFileNoteResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/official-reports/{officialReportId}/blocks/files/{nominationFileId}/note',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetOfficialReportFileNote<ThrowOnError extends boolean = false>(options: Options<ResetOfficialReportFileNoteData, ThrowOnError>): RequestResult<ResetOfficialReportFileNoteResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetOfficialReportFileNoteResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/official-reports/{officialReportId}/blocks/files/{nominationFileId}/note/edition', ...options });
    }
    
    public static listPresentationPlanOrdresDuJour<ThrowOnError extends boolean = false>(options?: Options<ListPresentationPlanOrdresDuJourData, ThrowOnError>): RequestResult<ListPresentationPlanOrdresDuJourResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListPresentationPlanOrdresDuJourResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/ordres-du-jour', ...options });
    }
    
    public static generatePresentationPlanHtml<ThrowOnError extends boolean = false>(options: Options<GeneratePresentationPlanHtmlData, ThrowOnError>): RequestResult<GeneratePresentationPlanHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<GeneratePresentationPlanHtmlResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/{planId}.html', ...options });
    }
    
    public static validatePresentationPlan<ThrowOnError extends boolean = false>(options: Options<ValidatePresentationPlanData, ThrowOnError>): RequestResult<ValidatePresentationPlanResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ValidatePresentationPlanResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/{planId}/validation', ...options });
    }
    
    public static listPresentedPlans<ThrowOnError extends boolean = false>(options?: Options<ListPresentedPlansData, ThrowOnError>): RequestResult<ListPresentedPlansResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListPresentedPlansResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/presented', ...options });
    }
    
    public static deleteJusticePresentationPlan<ThrowOnError extends boolean = false>(options: Options<DeleteJusticePresentationPlanData, ThrowOnError>): RequestResult<DeleteJusticePresentationPlanResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteJusticePresentationPlanResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/{planId}', ...options });
    }
    
    public static detailsPresentationPlanMetadata<ThrowOnError extends boolean = false>(options: Options<DetailsPresentationPlanMetadataData, ThrowOnError>): RequestResult<DetailsPresentationPlanMetadataResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsPresentationPlanMetadataResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/{planId}', ...options });
    }
    
    public static updateJusticePresentationPlan<ThrowOnError extends boolean = false>(options: Options<UpdateJusticePresentationPlanData, ThrowOnError>): RequestResult<UpdateJusticePresentationPlanResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateJusticePresentationPlanResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/presentation-plans/{planId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static listNonPresentedPlans<ThrowOnError extends boolean = false>(options?: Options<ListNonPresentedPlansData, ThrowOnError>): RequestResult<ListNonPresentedPlansResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListNonPresentedPlansResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans', ...options });
    }
    
    public static createJusticePresentationPlan<ThrowOnError extends boolean = false>(options: Options<CreateJusticePresentationPlanData, ThrowOnError>): RequestResult<CreateJusticePresentationPlanResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateJusticePresentationPlanResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/presentation-plans',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static detailsJusticePresentationPlanPdfDocument<ThrowOnError extends boolean = false>(options: Options<DetailsJusticePresentationPlanPdfDocumentData, ThrowOnError>): RequestResult<DetailsJusticePresentationPlanPdfDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<DetailsJusticePresentationPlanPdfDocumentResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/{planId}/url', ...options });
    }
    
    public static updatePresentationPlanHtml<ThrowOnError extends boolean = false>(options: Options<UpdatePresentationPlanHtmlData, ThrowOnError>): RequestResult<UpdatePresentationPlanHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<UpdatePresentationPlanHtmlResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/docs/v1/presentation-plans/{planId}/html',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static resetPresentationPlanDocument<ThrowOnError extends boolean = false>(options: Options<ResetPresentationPlanDocumentData, ThrowOnError>): RequestResult<ResetPresentationPlanDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetPresentationPlanDocumentResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/{planId}/document', ...options });
    }
    
    public static unPresentPlan<ThrowOnError extends boolean = false>(options: Options<UnPresentPlanData, ThrowOnError>): RequestResult<UnPresentPlanResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<UnPresentPlanResponses, unknown, ThrowOnError>({ url: '/api/docs/v1/presentation-plans/{planId}/presentation', ...options });
    }
    
    public static presentPlan<ThrowOnError extends boolean = false>(options: Options<PresentPlanData, ThrowOnError>): RequestResult<PresentPlanResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<PresentPlanResponses, unknown, ThrowOnError>({
            url: '/api/docs/v1/presentation-plans/{planId}/presentation',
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
    
    public static attachMemberCommentScreenshots<ThrowOnError extends boolean = false>(options: Options<AttachMemberCommentScreenshotsData, ThrowOnError>): RequestResult<AttachMemberCommentScreenshotsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<AttachMemberCommentScreenshotsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}/member-comments/screenshots',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static writeMemberComment<ThrowOnError extends boolean = false>(options: Options<WriteMemberCommentData, ThrowOnError>): RequestResult<WriteMemberCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteMemberCommentResponses, unknown, ThrowOnError>({
            url: '/api/sessions/v2/{sessionId}/files/{nominationFileId}/observations/{observationId}/member-comments',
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
    public static listCourtOfAppealFirstPresidents<ThrowOnError extends boolean = false>(options?: Options<ListCourtOfAppealFirstPresidentsData, ThrowOnError>): RequestResult<ListCourtOfAppealFirstPresidentsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListCourtOfAppealFirstPresidentsResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/cours-d-appel', ...options });
    }
    
    public static listCourtOfCassationHolders<ThrowOnError extends boolean = false>(options?: Options<ListCourtOfCassationHoldersData, ThrowOnError>): RequestResult<ListCourtOfCassationHoldersResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListCourtOfCassationHoldersResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/cour-de-cassation', ...options });
    }
    
    public static listJudicialCourtPresidents<ThrowOnError extends boolean = false>(options?: Options<ListJudicialCourtPresidentsData, ThrowOnError>): RequestResult<ListJudicialCourtPresidentsResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<ListJudicialCourtPresidentsResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/tribunaux-judiciaires', ...options });
    }
    
    public static withdrawPositionVacancy<ThrowOnError extends boolean = false>(options: Options<WithdrawPositionVacancyData, ThrowOnError>): RequestResult<WithdrawPositionVacancyResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<WithdrawPositionVacancyResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance', ...options });
    }
    
    public static findPositionVacancy<ThrowOnError extends boolean = false>(options: Options<FindPositionVacancyData, ThrowOnError>): RequestResult<FindPositionVacancyResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindPositionVacancyResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance', ...options });
    }
    
    public static declarePositionVacancy<ThrowOnError extends boolean = false>(options: Options<DeclarePositionVacancyData, ThrowOnError>): RequestResult<DeclarePositionVacancyResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<DeclarePositionVacancyResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static listCourtPoolApplications<ThrowOnError extends boolean = false>(options: Options<ListCourtPoolApplicationsData, ThrowOnError>): RequestResult<ListCourtPoolApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCourtPoolApplicationsResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/juridictions/{courtId}/candidatures', ...options });
    }
    
    public static listCourtPoolApplicationsAsExcel<ThrowOnError extends boolean = false>(options: Options<ListCourtPoolApplicationsAsExcelData, ThrowOnError>): RequestResult<ListCourtPoolApplicationsAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCourtPoolApplicationsAsExcelResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/juridictions/{courtId}/candidatures.xlsx', ...options });
    }
    
    public static listCourtOfCassationPoolApplications<ThrowOnError extends boolean = false>(options: Options<ListCourtOfCassationPoolApplicationsData, ThrowOnError>): RequestResult<ListCourtOfCassationPoolApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCourtOfCassationPoolApplicationsResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/cour-de-cassation/{position}/candidatures', ...options });
    }
    
    public static listCourtOfCassationPoolApplicationsAsExcel<ThrowOnError extends boolean = false>(options: Options<ListCourtOfCassationPoolApplicationsAsExcelData, ThrowOnError>): RequestResult<ListCourtOfCassationPoolApplicationsAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCourtOfCassationPoolApplicationsAsExcelResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/cour-de-cassation/{position}/candidatures.xlsx', ...options });
    }
    
    public static findCourtComment<ThrowOnError extends boolean = false>(options: Options<FindCourtCommentData, ThrowOnError>): RequestResult<FindCourtCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindCourtCommentResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/juridictions/{courtId}/commentaire', ...options });
    }
    
    public static writeCourtComment<ThrowOnError extends boolean = false>(options: Options<WriteCourtCommentData, ThrowOnError>): RequestResult<WriteCourtCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WriteCourtCommentResponses, unknown, ThrowOnError>({
            url: '/api/veille-des-postes/v1/juridictions/{courtId}/commentaire',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findPositionComment<ThrowOnError extends boolean = false>(options: Options<FindPositionCommentData, ThrowOnError>): RequestResult<FindPositionCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindPositionCommentResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/commentaire', ...options });
    }
    
    public static writePositionComment<ThrowOnError extends boolean = false>(options: Options<WritePositionCommentData, ThrowOnError>): RequestResult<WritePositionCommentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<WritePositionCommentResponses, unknown, ThrowOnError>({
            url: '/api/veille-des-postes/v1/titulaires/{magistratId}/commentaire',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static removePositionVacancyAttachment<ThrowOnError extends boolean = false>(options: Options<RemovePositionVacancyAttachmentData, ThrowOnError>): RequestResult<RemovePositionVacancyAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RemovePositionVacancyAttachmentResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance/pieces-jointes/{fileId}', ...options });
    }
    
    public static openPositionVacancyAttachment<ThrowOnError extends boolean = false>(options: Options<OpenPositionVacancyAttachmentData, ThrowOnError>): RequestResult<OpenPositionVacancyAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<OpenPositionVacancyAttachmentResponses, unknown, ThrowOnError>({ url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance/pieces-jointes/{fileId}', ...options });
    }
    
    public static renamePositionVacancyAttachment<ThrowOnError extends boolean = false>(options: Options<RenamePositionVacancyAttachmentData, ThrowOnError>): RequestResult<RenamePositionVacancyAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenamePositionVacancyAttachmentResponses, unknown, ThrowOnError>({
            url: '/api/veille-des-postes/v1/titulaires/{magistratId}/vacance/pieces-jointes/{fileId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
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

export class callsForApplications {
    public static listCallsForApplications<ThrowOnError extends boolean = false>(options: Options<ListCallsForApplicationsData, ThrowOnError>): RequestResult<ListCallsForApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCallsForApplicationsResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1', ...options });
    }
    
    public static createCallForApplications<ThrowOnError extends boolean = false>(options: Options<CreateCallForApplicationsData, ThrowOnError>): RequestResult<CreateCallForApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<CreateCallForApplicationsResponses, unknown, ThrowOnError>({
            url: '/api/calls-for-applications/v1',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static restoreProfiledPost<ThrowOnError extends boolean = false>(options: Options<RestoreProfiledPostData, ThrowOnError>): RequestResult<RestoreProfiledPostResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RestoreProfiledPostResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/profiled-posts/{profiledPostId}/withdrawal', ...options });
    }
    
    public static withdrawProfiledPost<ThrowOnError extends boolean = false>(options: Options<WithdrawProfiledPostData, ThrowOnError>): RequestResult<WithdrawProfiledPostResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<WithdrawProfiledPostResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/profiled-posts/{profiledPostId}/withdrawal', ...options });
    }
    
    public static deleteCallForApplications<ThrowOnError extends boolean = false>(options: Options<DeleteCallForApplicationsData, ThrowOnError>): RequestResult<DeleteCallForApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteCallForApplicationsResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}', ...options });
    }
    
    public static findCallForApplications<ThrowOnError extends boolean = false>(options: Options<FindCallForApplicationsData, ThrowOnError>): RequestResult<FindCallForApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindCallForApplicationsResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}', ...options });
    }
    
    public static updateCallForApplications<ThrowOnError extends boolean = false>(options: Options<UpdateCallForApplicationsData, ThrowOnError>): RequestResult<UpdateCallForApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateCallForApplicationsResponses, unknown, ThrowOnError>({
            url: '/api/calls-for-applications/v1/{callId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findCallForApplicationsForm<ThrowOnError extends boolean = false>(options?: Options<FindCallForApplicationsFormData, ThrowOnError>): RequestResult<FindCallForApplicationsFormResponses, unknown, ThrowOnError> {
        return (options?.client ?? client).get<FindCallForApplicationsFormResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/form', ...options });
    }
    
    public static listApplications<ThrowOnError extends boolean = false>(options: Options<ListApplicationsData, ThrowOnError>): RequestResult<ListApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListApplicationsResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/applications', ...options });
    }
    
    public static listApplicationsAsExcel<ThrowOnError extends boolean = false>(options: Options<ListApplicationsAsExcelData, ThrowOnError>): RequestResult<ListApplicationsAsExcelResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListApplicationsAsExcelResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/applications.xlsx', ...options });
    }
    
    public static findApplication<ThrowOnError extends boolean = false>(options: Options<FindApplicationData, ThrowOnError>): RequestResult<FindApplicationResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindApplicationResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/applications/{applicationId}', ...options });
    }
    
    public static findApplicationAttachment<ThrowOnError extends boolean = false>(options: Options<FindApplicationAttachmentData, ThrowOnError>): RequestResult<FindApplicationAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindApplicationAttachmentResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/applications/{applicationId}/attachment', ...options });
    }
    
    public static listCallForApplicationsAttachments<ThrowOnError extends boolean = false>(options: Options<ListCallForApplicationsAttachmentsData, ThrowOnError>): RequestResult<ListCallForApplicationsAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCallForApplicationsAttachmentsResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/attachments', ...options });
    }
    
    public static addCallForApplicationsAttachments<ThrowOnError extends boolean = false>(options: Options<AddCallForApplicationsAttachmentsData, ThrowOnError>): RequestResult<AddCallForApplicationsAttachmentsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<AddCallForApplicationsAttachmentsResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/calls-for-applications/v1/{callId}/attachments',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static removeCallForApplicationsAttachment<ThrowOnError extends boolean = false>(options: Options<RemoveCallForApplicationsAttachmentData, ThrowOnError>): RequestResult<RemoveCallForApplicationsAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RemoveCallForApplicationsAttachmentResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/attachments/{fileId}', ...options });
    }
    
    public static openCallForApplicationsAttachment<ThrowOnError extends boolean = false>(options: Options<OpenCallForApplicationsAttachmentData, ThrowOnError>): RequestResult<OpenCallForApplicationsAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<OpenCallForApplicationsAttachmentResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/attachments/{fileId}', ...options });
    }
    
    public static renameCallForApplicationsAttachment<ThrowOnError extends boolean = false>(options: Options<RenameCallForApplicationsAttachmentData, ThrowOnError>): RequestResult<RenameCallForApplicationsAttachmentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).patch<RenameCallForApplicationsAttachmentResponses, unknown, ThrowOnError>({
            url: '/api/calls-for-applications/v1/{callId}/attachments/{fileId}',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static removeCallForApplicationsSignedDocument<ThrowOnError extends boolean = false>(options: Options<RemoveCallForApplicationsSignedDocumentData, ThrowOnError>): RequestResult<RemoveCallForApplicationsSignedDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<RemoveCallForApplicationsSignedDocumentResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/signed-document/{fileId}', ...options });
    }
    
    public static listCallForApplicationsPosts<ThrowOnError extends boolean = false>(options: Options<ListCallForApplicationsPostsData, ThrowOnError>): RequestResult<ListCallForApplicationsPostsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<ListCallForApplicationsPostsResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/posts', ...options });
    }
    
    public static publishCallForApplications<ThrowOnError extends boolean = false>(options: Options<PublishCallForApplicationsData, ThrowOnError>): RequestResult<PublishCallForApplicationsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<PublishCallForApplicationsResponses, unknown, ThrowOnError>({
            url: '/api/calls-for-applications/v1/{callId}/publication',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static deleteCallForApplicationsDocument<ThrowOnError extends boolean = false>(options: Options<DeleteCallForApplicationsDocumentData, ThrowOnError>): RequestResult<DeleteCallForApplicationsDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<DeleteCallForApplicationsDocumentResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/document', ...options });
    }
    
    public static findCallForApplicationsDocument<ThrowOnError extends boolean = false>(options: Options<FindCallForApplicationsDocumentData, ThrowOnError>): RequestResult<FindCallForApplicationsDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindCallForApplicationsDocumentResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/document', ...options });
    }
    
    public static generateCallForApplicationsDocument<ThrowOnError extends boolean = false>(options: Options<GenerateCallForApplicationsDocumentData, ThrowOnError>): RequestResult<GenerateCallForApplicationsDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<GenerateCallForApplicationsDocumentResponses, unknown, ThrowOnError>({
            url: '/api/calls-for-applications/v1/{callId}/document',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static updateCallForApplicationsDocument<ThrowOnError extends boolean = false>(options: Options<UpdateCallForApplicationsDocumentData, ThrowOnError>): RequestResult<UpdateCallForApplicationsDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateCallForApplicationsDocumentResponses, unknown, ThrowOnError>({
            url: '/api/calls-for-applications/v1/{callId}/document',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static findCallForApplicationsDocumentHtml<ThrowOnError extends boolean = false>(options: Options<FindCallForApplicationsDocumentHtmlData, ThrowOnError>): RequestResult<FindCallForApplicationsDocumentHtmlResponses, unknown, ThrowOnError> {
        return (options.client ?? client).get<FindCallForApplicationsDocumentHtmlResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/document.html', ...options });
    }
    
    public static changeCallForApplicationsDocumentRecipients<ThrowOnError extends boolean = false>(options: Options<ChangeCallForApplicationsDocumentRecipientsData, ThrowOnError>): RequestResult<ChangeCallForApplicationsDocumentRecipientsResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<ChangeCallForApplicationsDocumentRecipientsResponses, unknown, ThrowOnError>({
            url: '/api/calls-for-applications/v1/{callId}/document/recipients',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    }
    
    public static resetCallForApplicationsDocumentText<ThrowOnError extends boolean = false>(options: Options<ResetCallForApplicationsDocumentTextData, ThrowOnError>): RequestResult<ResetCallForApplicationsDocumentTextResponses, unknown, ThrowOnError> {
        return (options.client ?? client).delete<ResetCallForApplicationsDocumentTextResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/document/text', ...options });
    }
    
    public static updateCallForApplicationsDocumentText<ThrowOnError extends boolean = false>(options: Options<UpdateCallForApplicationsDocumentTextData, ThrowOnError>): RequestResult<UpdateCallForApplicationsDocumentTextResponses, unknown, ThrowOnError> {
        return (options.client ?? client).put<UpdateCallForApplicationsDocumentTextResponses, unknown, ThrowOnError>({
            ...formDataBodySerializer,
            url: '/api/calls-for-applications/v1/{callId}/document/text',
            ...options,
            headers: {
                'Content-Type': null,
                ...options.headers
            }
        });
    }
    
    public static validateCallForApplicationsDocument<ThrowOnError extends boolean = false>(options: Options<ValidateCallForApplicationsDocumentData, ThrowOnError>): RequestResult<ValidateCallForApplicationsDocumentResponses, unknown, ThrowOnError> {
        return (options.client ?? client).post<ValidateCallForApplicationsDocumentResponses, unknown, ThrowOnError>({ url: '/api/calls-for-applications/v1/{callId}/document/validation', ...options });
    }
    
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
