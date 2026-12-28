import { generatePath, redirect, type RouteObject } from 'react-router';

import { AUTHORIZED_ROLES } from '@/features/auth/constants/authorized-roles.constants';
import { capabilityGuard, roleGuard } from '@/features/auth/guards/role-guard';
import { RootLayout } from '@/layout/RootLayout';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ErrorPage } from '@/pages/error/ErrorPage';
import { feedbackStatusPath } from '@/pages/spaces/admin/feedback-status-paths';
import {
  courDeCassationPositionPath,
  FIRST_COUR_DE_CASSATION_POSITION,
} from '@/pages/veille-des-postes/cour-de-cassation-position-paths';
import {
  LEGACY_GDS_MEMBERS_PATH,
  LEGACY_GDS_PATHS,
  redirectFromGdsPath,
  redirectToGdsPath,
  redirectToMemberMagistratDetails,
  ROUTE_PATHS,
  type VeilleDesPostesPaths,
} from '@/utils/route-path.utils';

function veilleDesPostesRoutes(paths: VeilleDesPostesPaths): RouteObject[] {
  return [
    {
      children: [
        {
          index: true,
          loader: () => redirect(paths.VEILLE_DES_POSTES_COURS_D_APPEL),
        },
        {
          lazy: () =>
            import('@/pages/veille-des-postes/CoursDAppelTab').then(({ CoursDAppelTab }) => ({
              Component: CoursDAppelTab,
            })),
          path: paths.VEILLE_DES_POSTES_COURS_D_APPEL,
        },
        {
          lazy: () =>
            import('@/pages/veille-des-postes/TribunauxJudiciairesTab').then(
              ({ TribunauxJudiciairesTab }) => ({
                Component: TribunauxJudiciairesTab,
              }),
            ),
          path: paths.VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES,
        },
        {
          loader: () => redirect(courDeCassationPositionPath(FIRST_COUR_DE_CASSATION_POSITION, paths)),
          path: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION,
        },
        {
          lazy: () =>
            import('@/pages/veille-des-postes/CourDeCassationTab').then(({ CourDeCassationTab }) => ({
              Component: CourDeCassationTab,
            })),
          path: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_POSITION,
        },
      ],
      lazy: () =>
        import('@/pages/veille-des-postes/VeilleDesPostesPage').then(({ VeilleDesPostesPage }) => ({
          Component: VeilleDesPostesPage,
        })),
      path: paths.VEILLE_DES_POSTES,
    },
    {
      lazy: () =>
        import('@/pages/veille-des-postes/VivierPage').then(({ CourDAppelVivierPage }) => ({
          Component: CourDAppelVivierPage,
        })),
      path: paths.VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER,
    },
    {
      lazy: () =>
        import('@/pages/veille-des-postes/VivierPage').then(({ TribunalJudiciaireVivierPage }) => ({
          Component: TribunalJudiciaireVivierPage,
        })),
      path: paths.VEILLE_DES_POSTES_TRIBUNAL_JUDICIAIRE_VIVIER,
    },
    {
      lazy: () =>
        import('@/pages/veille-des-postes/VivierPage').then(({ CourDeCassationVivierPage }) => ({
          Component: CourDeCassationVivierPage,
        })),
      path: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER,
    },
    {
      lazy: () =>
        import('@/pages/veille-des-postes/VivierPage').then(({ CourDeCassationChamberVivierPage }) => ({
          Component: CourDeCassationChamberVivierPage,
        })),
      path: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBER_VIVIER,
    },
    {
      lazy: () =>
        import('@/pages/veille-des-postes/VivierPage').then(({ CourDeCassationProfiledPostVivierPage }) => ({
          Component: CourDeCassationProfiledPostVivierPage,
        })),
      path: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_PROFILED_POST_VIVIER,
    },
  ];
}

export const routes: RouteObject[] = [
  {
    children: [
      {
        element: <LoginPage />,
        index: true,
        path: '/',
      },
      {
        element: <LoginPage />,
        path: ROUTE_PATHS.LOGIN,
      },
      {
        lazy: () =>
          import('@/pages/accessibility/AccessibilityPage').then(({ AccessibilityPage }) => ({
            Component: AccessibilityPage,
          })),
        path: ROUTE_PATHS.ACCESSIBILITY,
      },
      {
        children: [
          {
            lazy: () =>
              import('@/pages/account/AccountPage').then(({ AccountPage }) => ({ Component: AccountPage })),
            path: ROUTE_PATHS.ACCOUNT,
          },
          {
            lazy: () =>
              import('@/pages/survey/SurveyPage').then(({ SurveyPage }) => ({
                Component: SurveyPage,
              })),
            path: ROUTE_PATHS.SURVEY,
          },
          {
            lazy: () =>
              import('@/pages/help/HelpCenterPage').then(({ HelpCenterPage }) => ({
                Component: HelpCenterPage,
              })),
            path: ROUTE_PATHS.HELP,
          },
          {
            loader: () => redirect(ROUTE_PATHS.HELP),
            path: '/aide/manuel',
          },
          {
            lazy: () =>
              import('@/pages/summary/SummaryPage').then(({ SummaryPage }) => ({ Component: SummaryPage })),
            path: ROUTE_PATHS.SUMMARY,
          },
          {
            lazy: () =>
              import('@/pages/sessions/LolfiRedirectMagistratPage').then(({ LolfiRedirectMagistrat }) => ({
                Component: LolfiRedirectMagistrat,
              })),
            path: ROUTE_PATHS.REDIRECT_MAGISTRAT_LOLFI,
          },
        ],
        loader: roleGuard(AUTHORIZED_ROLES.ALL),
      },
      {
        children: [
          {
            lazy: () =>
              import('@/pages/spaces/member/MemberHomePage').then(({ MemberHomePage }) => ({
                Component: MemberHomePage,
              })),
            path: ROUTE_PATHS.TRANSPARENCES.DASHBOARD,
          },
          {
            children: [
              {
                lazy: () =>
                  import('@/pages/sessions/MemberArchivedSessionsPage').then(
                    ({ MemberArchivedSessionsPage }) => ({ Component: MemberArchivedSessionsPage }),
                  ),
                path: ROUTE_PATHS.TRANSPARENCES.ARCHIVED_SESSIONS,
              },
              {
                children: [
                  {
                    index: true,
                    lazy: () =>
                      import('@/pages/reports/ReportListPage').then(({ default: ReportListPage }) => ({
                        Component: ReportListPage,
                      })),
                  },
                  {
                    lazy: () =>
                      import('@/pages/reports/MemberAuditionsTab').then(({ MemberAuditionsTab }) => ({
                        Component: MemberAuditionsTab,
                      })),
                    path: ROUTE_PATHS.TRANSPARENCES.DETAIL_SESSION_GDS_AUDITIONS,
                  },
                  {
                    lazy: () =>
                      import('@/pages/reports/MemberAttachmentsTab').then(({ MemberAttachmentsTab }) => ({
                        Component: MemberAttachmentsTab,
                      })),
                    path: ROUTE_PATHS.TRANSPARENCES.DETAIL_SESSION_GDS_ATTACHMENTS,
                  },
                ],
                lazy: () =>
                  import('@/pages/reports/MemberSessionLayout').then(({ MemberSessionLayout }) => ({
                    Component: MemberSessionLayout,
                  })),
                path: ROUTE_PATHS.TRANSPARENCES.DETAIL_SESSION_GDS,
              },
            ],
            lazy: () =>
              import('@/pages/spaces/member/MemberContentLayout').then(({ MemberContentLayout }) => ({
                Component: MemberContentLayout,
              })),
          },
          {
            lazy: () =>
              import('@/pages/reports/ReportOverviewPage').then(({ default: ReportOverviewPage }) => ({
                Component: ReportOverviewPage,
              })),
            path: ROUTE_PATHS.TRANSPARENCES.DETAILS_REPORTS,
          },
          {
            lazy: () =>
              import('@/pages/observations/ObservationDetailsPage').then(({ ObservationDetailsPage }) => ({
                Component: ObservationDetailsPage,
              })),
            path: ROUTE_PATHS.TRANSPARENCES.OBSERVATION_DETAILS,
          },
          {
            lazy: () =>
              import('@/pages/magistrats/MagistratSearchPage').then(({ MagistratSearchPage }) => ({
                Component: MagistratSearchPage,
              })),
            path: ROUTE_PATHS.MEMBER.MAGISTRAT_SEARCH,
          },
          {
            lazy: () =>
              import('@/pages/magistrats/MagistratDetailsPage').then(({ MagistratDetailsPage }) => ({
                Component: MagistratDetailsPage,
              })),
            path: ROUTE_PATHS.MEMBER.MAGISTRAT_DETAILS,
          },
          {
            loader: redirectToMemberMagistratDetails,
            path: ROUTE_PATHS.TRANSPARENCES.MAGISTRAT_DETAILS,
          },
          {
            children: veilleDesPostesRoutes(ROUTE_PATHS.TRANSPARENCES.CSM),
            loader: roleGuard(AUTHORIZED_ROLES.CSM_MEMBER),
          },
        ],
        loader: roleGuard(AUTHORIZED_ROLES.MEMBER),
      },
      {
        children: [
          {
            index: true,
            lazy: () =>
              import('@/pages/spaces/secretariat-general/SecretariatGeneralPage').then(
                ({ SecretariatGeneralPage }) => ({ Component: SecretariatGeneralPage }),
              ),
          },
          {
            loader: () => redirect(ROUTE_PATHS.SG.GDS.MANAGE_SESSION),
            path: '/secretariat-general/nouvelle-transparence',
          },
          {
            loader: () => redirect(ROUTE_PATHS.SG.GDS.MANAGE_SESSION),
            path: ROUTE_PATHS.SG.GDS.ROOT,
          },
          ...LEGACY_GDS_PATHS.map((path) => ({ loader: redirectToGdsPath, path })),
          { loader: redirectFromGdsPath, path: LEGACY_GDS_MEMBERS_PATH },
          ...veilleDesPostesRoutes(ROUTE_PATHS.SG.CSM),
          {
            loader: () => redirect(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES),
            path: ROUTE_PATHS.SG.CSM.ROOT,
          },
          {
            children: [
              {
                index: true,
                // keeps the filters of a saved link
                loader: ({ request }) =>
                  redirect(
                    `${ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING}${new URL(request.url).search}`,
                  ),
              },
              {
                lazy: () =>
                  import('@/pages/calls-for-applications/CallsForApplicationsTab').then(
                    ({ OngoingCallsForApplicationsTab }) => ({ Component: OngoingCallsForApplicationsTab }),
                  ),
                path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING,
              },
              {
                lazy: () =>
                  import('@/pages/calls-for-applications/CallsForApplicationsTab').then(
                    ({ PastCallsForApplicationsTab }) => ({ Component: PastCallsForApplicationsTab }),
                  ),
                path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_PAST,
              },
              {
                lazy: () =>
                  import('@/pages/calls-for-applications/CallsForApplicationsTab').then(
                    ({ UnrecognisedEmailsCallsForApplicationsTab }) => ({
                      Component: UnrecognisedEmailsCallsForApplicationsTab,
                    }),
                  ),
                loader: roleGuard(AUTHORIZED_ROLES.NONE),
                path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_UNRECOGNISED_EMAILS,
              },
            ],
            lazy: () =>
              import('@/pages/calls-for-applications/CallsForApplicationsPage').then(
                ({ CallsForApplicationsPage }) => ({ Component: CallsForApplicationsPage }),
              ),
            path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS,
          },
          {
            lazy: () =>
              import('@/pages/calls-for-applications/CallForApplicationsDetailsPage').then(
                ({ CallForApplicationsDetailsPage }) => ({ Component: CallForApplicationsDetailsPage }),
              ),
            path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DETAILS,
          },
          {
            lazy: () =>
              import('@/pages/calls-for-applications/CallForApplicationsDocumentPage').then(
                ({ CallForApplicationsDocumentPage }) => ({ Component: CallForApplicationsDocumentPage }),
              ),
            path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DOCUMENT,
          },
          {
            lazy: () =>
              import('@/pages/calls-for-applications/CallForApplicationsDocumentTextPage').then(
                ({ CallForApplicationsDocumentTextPage }) => ({
                  Component: CallForApplicationsDocumentTextPage,
                }),
              ),
            path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DOCUMENT_TEXT,
          },
          {
            lazy: () =>
              import('@/pages/csm/CsmUpcomingPages').then(({ SelectionProcessPage }) => ({
                Component: SelectionProcessPage,
              })),
            path: ROUTE_PATHS.SG.CSM.SELECTION_PROCESS,
          },
          {
            children: [
              {
                index: true,
                lazy: () =>
                  import('@/pages/transparence/TransparencePropositionsTab').then(
                    ({ TransparencePropositionsTab }) => ({ Component: TransparencePropositionsTab }),
                  ),
              },
              {
                lazy: () =>
                  import('@/pages/transparence/TransparenceObservationsTab').then(
                    ({ TransparenceObservationsTab }) => ({ Component: TransparenceObservationsTab }),
                  ),
                path: ROUTE_PATHS.SG.GDS.SESSION_ID_OBSERVATIONS,
              },
              {
                lazy: () =>
                  import('@/pages/transparence/TransparenceAuditionsTab').then(
                    ({ TransparenceAuditionsTab }) => ({
                      Component: TransparenceAuditionsTab,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.SESSION_ID_AUDITIONS,
              },
              {
                lazy: () =>
                  import('@/pages/transparence/TransparenceMissingEvaluationsTab').then(
                    ({ TransparenceMissingEvaluationsTab }) => ({
                      Component: TransparenceMissingEvaluationsTab,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.SESSION_ID_MISSING_EVALUATIONS,
              },
              {
                lazy: () =>
                  import('@/pages/transparence/TransparenceDocumentsTab').then(
                    ({ TransparenceDocumentsTab }) => ({ Component: TransparenceDocumentsTab }),
                  ),
                path: ROUTE_PATHS.SG.GDS.SESSION_ID_DOCUMENTS,
              },
              {
                lazy: () =>
                  import('@/pages/transparence/TransparenceAttachmentsTab').then(
                    ({ TransparenceAttachmentsTab }) => ({ Component: TransparenceAttachmentsTab }),
                  ),
                path: ROUTE_PATHS.SG.GDS.SESSION_ID_ATTACHMENTS,
              },
            ],
            lazy: () =>
              import('@/pages/transparence/TransparencePage').then(({ TransparencePage }) => ({
                Component: TransparencePage,
              })),
            path: ROUTE_PATHS.SG.GDS.SESSION_ID,
          },
          {
            lazy: () =>
              import('@/pages/transparence/SessionCommentPage').then(({ SessionCommentPage }) => ({
                Component: SessionCommentPage,
              })),
            path: ROUTE_PATHS.SG.GDS.SESSION_ID_COMMENT,
          },
          {
            lazy: () =>
              import('@/pages/observations/ObservationDetailsPage').then(({ ObservationDetailsPage }) => ({
                Component: ObservationDetailsPage,
              })),
            path: ROUTE_PATHS.SG.GDS.OBSERVATION_DETAILS,
          },
          {
            lazy: () =>
              import('@/pages/magistrats/MagistratSearchPage').then(({ MagistratSearchPage }) => ({
                Component: MagistratSearchPage,
              })),
            path: ROUTE_PATHS.SG.MAGISTRAT_SEARCH,
          },
          {
            lazy: () =>
              import('@/pages/magistrats/MagistratDetailsPage').then(({ MagistratDetailsPage }) => ({
                Component: MagistratDetailsPage,
              })),
            path: ROUTE_PATHS.SG.MAGISTRAT_DETAILS,
          },
          {
            lazy: () =>
              import('@/pages/sessions/ManageSessionPage').then(({ ManageSessionPage }) => ({
                Component: ManageSessionPage,
              })),
            path: ROUTE_PATHS.SG.GDS.MANAGE_SESSION,
          },
          {
            lazy: () =>
              import('@/pages/sessions/ArchivedSessionsPage').then(({ ArchivedSessionsPage }) => ({
                Component: ArchivedSessionsPage,
              })),
            path: ROUTE_PATHS.SG.GDS.ARCHIVED_SESSIONS,
          },
          {
            children: [
              {
                index: true,
                // opens on the siège, with the filters of a link saved before the tabs
                loader: ({ request }) =>
                  redirect(
                    `${ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_SIEGE}${new URL(request.url).search}`,
                  ),
              },
              {
                lazy: () =>
                  import('@/pages/observations/FollowedUpObservationsTab').then(
                    ({ SiegeFollowedUpObservationsTab }) => ({ Component: SiegeFollowedUpObservationsTab }),
                  ),
                path: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_SIEGE,
              },
              {
                lazy: () =>
                  import('@/pages/observations/FollowedUpObservationsTab').then(
                    ({ ParquetFollowedUpObservationsTab }) => ({
                      Component: ParquetFollowedUpObservationsTab,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_PARQUET,
              },
            ],
            lazy: () =>
              import('@/pages/observations/FollowedUpObservationsPage').then(
                ({ FollowedUpObservationsPage }) => ({ Component: FollowedUpObservationsPage }),
              ),
            path: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS,
          },
          {
            lazy: () =>
              import('@/pages/members/MemberListPage').then(({ MemberListPage }) => ({
                Component: MemberListPage,
              })),
            path: ROUTE_PATHS.SG.MANAGE_MEMBERS,
          },
          {
            lazy: () =>
              import('@/pages/members/DetailsMemberPage').then(({ DetailsMemberPage }) => ({
                Component: DetailsMemberPage,
              })),
            path: ROUTE_PATHS.SG.MANAGE_SINGLE_MEMBER,
          },
          {
            children: [
              {
                lazy: () =>
                  import('@/pages/documents/ordre-du-jour/OrdreDuJourPage').then(
                    ({ CreateOrdreDuJourPage }) => ({
                      Component: CreateOrdreDuJourPage,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_NEW,
              },
              {
                lazy: () =>
                  import('@/pages/documents/ordre-du-jour/OrdreDuJourUpdateMetadataPage').then(
                    ({ OrdreDuJourUpdateMetadataPage }) => ({ Component: OrdreDuJourUpdateMetadataPage }),
                  ),
                path: ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_UPDATE_METADATA,
              },
              {
                lazy: () =>
                  import('@/pages/documents/ordre-du-jour/OrdreDuJourUpdateFilesPage').then(
                    ({ OrdreDuJourUpdateFilesPage }) => ({ Component: OrdreDuJourUpdateFilesPage }),
                  ),
                path: ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_UPDATE_FILES,
              },
              {
                lazy: () =>
                  import('@/pages/documents/ordre-du-jour/OrdreDuJourPreviewPage').then(
                    ({ OrdreDuJourPreviewPage }) => ({
                      Component: OrdreDuJourPreviewPage,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW,
              },
              {
                lazy: () =>
                  import('@/pages/documents/ordre-du-jour/OrdreDuJourEditPage').then(
                    ({ OrdreDuJourEditPage }) => ({
                      Component: OrdreDuJourEditPage,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_EDIT,
              },
            ],
            lazy: () =>
              import('@/pages/documents/ordre-du-jour/OrdreDuJourLayout').then(({ OrdreDuJourLayout }) => ({
                Component: OrdreDuJourLayout,
              })),
          },
          {
            children: [
              {
                lazy: () =>
                  import('@/pages/documents/official-report/OfficialReportPage').then(
                    ({ CreateOrUpdateOfficialReportPage }) => ({
                      Component: CreateOrUpdateOfficialReportPage,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.OFFICIAL_REPORT_NEW,
              },
              {
                lazy: () =>
                  import('@/pages/documents/official-report/OfficialReportPage').then(
                    ({ CreateOrUpdateOfficialReportPage }) => ({
                      Component: CreateOrUpdateOfficialReportPage,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.OFFICIAL_REPORT_UPDATE,
              },
              {
                lazy: () =>
                  import('@/pages/documents/official-report/OfficialReportPreviewPage').then(
                    ({ OfficialReportPreviewPage }) => ({ Component: OfficialReportPreviewPage }),
                  ),
                path: ROUTE_PATHS.SG.GDS.OFFICIAL_REPORT_PREVIEW,
              },
              {
                lazy: () =>
                  import('@/pages/documents/official-report/OfficialReportEditPage').then(
                    ({ OfficialReportEditPage }) => ({ Component: OfficialReportEditPage }),
                  ),
                path: ROUTE_PATHS.SG.GDS.OFFICIAL_REPORT_EDIT,
              },
            ],
            lazy: () =>
              import('@/pages/documents/official-report/OfficialReportLayout').then(
                ({ OfficialReportLayout }) => ({ Component: OfficialReportLayout }),
              ),
          },
          {
            children: [
              {
                children: [
                  {
                    lazy: () =>
                      import('@/pages/documents/presentations/PresentationsTabOrdresDuJour').then(
                        ({ PresentationsTabOrdresDuJour }) => ({ Component: PresentationsTabOrdresDuJour }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.PRESENTATIONS_ORDRES_DU_JOUR,
                  },
                  {
                    loader: () => redirect(ROUTE_PATHS.SG.GDS.PRESENTATIONS_PAST),
                    path: '/secretariat-general/restitutions/passees',
                  },
                  {
                    lazy: () =>
                      import('@/pages/documents/presentations/PresentationsTabPast').then(
                        ({ PresentationsTabPast }) => ({ Component: PresentationsTabPast }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.PRESENTATIONS_PAST,
                  },
                  {
                    lazy: () =>
                      import('@/pages/documents/presentations/PresentationsTabReady').then(
                        ({ PresentationsTabReady }) => ({ Component: PresentationsTabReady }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.PRESENTATIONS_READY,
                  },
                ],
                lazy: () =>
                  import('@/pages/documents/presentations/PresentationsTabsPage').then(
                    ({ PresentationsTabsPage }) => ({
                      Component: PresentationsTabsPage,
                    }),
                  ),
              },
              {
                lazy: () =>
                  import('@/pages/documents/presentations/PresentationUpsertPage').then(
                    ({ PresentationUpsertPage }) => ({ Component: PresentationUpsertPage }),
                  ),
                path: ROUTE_PATHS.SG.GDS.PRESENTATIONS_NEW,
              },
              {
                children: [
                  {
                    lazy: () =>
                      import('@/pages/documents/presentations/PresentationUpsertPage').then(
                        ({ PresentationUpsertPage }) => ({ Component: PresentationUpsertPage }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.PRESENTATIONS_UPDATE,
                  },
                  {
                    lazy: () =>
                      import('@/pages/documents/presentations/PresentationsPreviewPage').then(
                        ({ PresentationPreviewPage }) => ({ Component: PresentationPreviewPage }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.PRESENTATIONS_PREVIEW,
                  },
                  {
                    lazy: () =>
                      import('@/pages/documents/presentations/PresentationEditPage').then(
                        ({ PresentationEditPage }) => ({ Component: PresentationEditPage }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.PRESENTATIONS_EDIT,
                  },
                ],
                lazy: () =>
                  import('@/pages/documents/presentations/PresentationPlanLayout').then(
                    ({ PresentationPlanLayout }) => ({ Component: PresentationPlanLayout }),
                  ),
              },
            ],
            lazy: () =>
              import('@/pages/documents/presentations/PresentationsLayout').then(
                ({ PresentationsLayout }) => ({
                  Component: PresentationsLayout,
                }),
              ),
          },
        ],
        loader: roleGuard(AUTHORIZED_ROLES.SG),
        path: ROUTE_PATHS.SG.DASHBOARD,
      },
      {
        children: [
          {
            lazy: () =>
              import('@/pages/spaces/admin/IngestLolfiArchivePage').then(({ IngestLolfiArchivePage }) => ({
                Component: IngestLolfiArchivePage,
              })),
            path: ROUTE_PATHS.ADMIN.INGEST_LOLFI,
          },
          {
            loader: () => redirect(ROUTE_PATHS.SG.GDS.MANAGE_SESSION),
            path: '/admin/lodam',
          },
          {
            children: [
              {
                lazy: () =>
                  import('@/pages/spaces/admin/AdminJobDetailsPage').then(({ AdminJobDetailsPage }) => ({
                    Component: AdminJobDetailsPage,
                  })),
                path: ROUTE_PATHS.ADMIN.DETAILS_JOB,
              },
            ],
            lazy: () =>
              import('@/pages/spaces/admin/AdminJobsPage').then(({ AdminJobsPage }) => ({
                Component: AdminJobsPage,
              })),
            path: ROUTE_PATHS.ADMIN.LIST_JOBS,
          },
          {
            lazy: () =>
              import('@/pages/spaces/admin/AdminSurveysPage').then(({ AdminSurveysPage }) => ({
                Component: AdminSurveysPage,
              })),
            path: ROUTE_PATHS.ADMIN.SURVEYS,
          },
          {
            lazy: () =>
              import('@/pages/spaces/admin/AdminFeedbacksPage').then(({ AdminFeedbacksPage }) => ({
                Component: AdminFeedbacksPage,
              })),
            path: ROUTE_PATHS.ADMIN.FEEDBACKS_STATUS,
          },
          {
            loader: () => redirect(feedbackStatusPath('NEW')),
            path: ROUTE_PATHS.ADMIN.FEEDBACKS,
          },
          {
            loader: () => redirect(ROUTE_PATHS.ADMIN.LIST_JOBS),
            path: '/admin/jobs',
          },
          {
            loader: ({ params }) =>
              redirect(generatePath(ROUTE_PATHS.ADMIN.DETAILS_JOB, { jobId: params.jobId! })),
            path: '/admin/jobs/:jobId',
          },
          {
            loader: () => redirect(ROUTE_PATHS.ADMIN.USERS),
            path: '/admin/users',
          },
          {
            loader: ({ params }) =>
              redirect(generatePath(ROUTE_PATHS.ADMIN.USER_DETAIL, { userId: params.userId! })),
            path: '/admin/users/:userId',
          },
          {
            lazy: () =>
              import('@/pages/spaces/admin/AdminApiClientsPage').then(({ AdminApiClientsPage }) => ({
                Component: AdminApiClientsPage,
              })),
            loader: capabilityGuard('canManageApiClients'),
            path: ROUTE_PATHS.ADMIN.API_CLIENTS,
          },
          {
            lazy: () =>
              import('@/pages/spaces/admin/AdminActionLogPage').then(({ AdminActionLogPage }) => ({
                Component: AdminActionLogPage,
              })),
            path: ROUTE_PATHS.ADMIN.ACTION_LOG,
          },
          {
            lazy: () =>
              import('@/pages/spaces/admin/AdminHelpPage').then(({ AdminHelpPage }) => ({
                Component: AdminHelpPage,
              })),
            path: ROUTE_PATHS.ADMIN.HELP,
          },
          {
            lazy: () =>
              import('@/pages/spaces/admin/AdminUserListPage').then(({ AdminUserListPage }) => ({
                Component: AdminUserListPage,
              })),
            path: ROUTE_PATHS.ADMIN.USERS,
          },
          {
            lazy: () =>
              import('@/pages/spaces/admin/AdminUserDetailPage').then(({ AdminUserDetailPage }) => ({
                Component: AdminUserDetailPage,
              })),
            path: ROUTE_PATHS.ADMIN.USER_DETAIL,
          },
        ],
        loader: roleGuard(AUTHORIZED_ROLES.NONE),
        path: ROUTE_PATHS.ADMIN.ROOT,
      },
    ],
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    hydrateFallbackElement: null,
    path: '/',
  },
];
