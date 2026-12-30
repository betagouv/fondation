import { generatePath, redirect, type RouteObject } from 'react-router';

import { AUTHORIZED_ROLES } from '@/features/auth/constants/authorized-roles.constants';
import { capabilityGuard, roleGuard } from '@/features/auth/guards/role-guard';
import { RootLayout } from '@/layout/RootLayout';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ErrorPage } from '@/pages/error/ErrorPage';
import { feedbackStatusPath } from '@/pages/spaces/admin/feedback-status-paths';
import {
  courDeCassationFonctionPath,
  FIRST_COUR_DE_CASSATION_FONCTION,
} from '@/pages/veille-des-postes/cour-de-cassation-fonction-paths';
import {
  LEGACY_GDS_MEMBRES_PATH,
  LEGACY_GDS_PATHS,
  redirectFromGdsPath,
  redirectToGdsPath,
  redirectToMembreMagistratDetails,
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
          loader: () => redirect(courDeCassationFonctionPath(FIRST_COUR_DE_CASSATION_FONCTION, paths)),
          path: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION,
        },
        {
          lazy: () =>
            import('@/pages/veille-des-postes/CourDeCassationTab').then(({ CourDeCassationTab }) => ({
              Component: CourDeCassationTab,
            })),
          path: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_FONCTION,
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
        import('@/pages/veille-des-postes/VivierPage').then(({ CourDeCassationPosteProfileVivierPage }) => ({
          Component: CourDeCassationPosteProfileVivierPage,
        })),
      path: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_POSTE_PROFILE_VIVIER,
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
              import('@/pages/synthese/SynthesePage').then(({ SynthesePage }) => ({
                Component: SynthesePage,
              })),
            path: ROUTE_PATHS.SYNTHESE,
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
              import('@/pages/spaces/membre/MembreHomePage').then(({ MembreHomePage }) => ({
                Component: MembreHomePage,
              })),
            path: ROUTE_PATHS.TRANSPARENCES.DASHBOARD,
          },
          {
            children: [
              {
                lazy: () =>
                  import('@/pages/sessions/MembreArchivedSessionsPage').then(
                    ({ MembreArchivedSessionsPage }) => ({ Component: MembreArchivedSessionsPage }),
                  ),
                path: ROUTE_PATHS.TRANSPARENCES.ARCHIVED_SESSIONS,
              },
              {
                children: [
                  {
                    index: true,
                    lazy: () =>
                      import('@/pages/rapports/RapportListPage').then(({ default: RapportListPage }) => ({
                        Component: RapportListPage,
                      })),
                  },
                  {
                    lazy: () =>
                      import('@/pages/rapports/MembreAuditionsTab').then(({ MembreAuditionsTab }) => ({
                        Component: MembreAuditionsTab,
                      })),
                    path: ROUTE_PATHS.TRANSPARENCES.DETAIL_SESSION_GDS_AUDITIONS,
                  },
                  {
                    lazy: () =>
                      import('@/pages/rapports/MembreAttachmentsTab').then(({ MembreAttachmentsTab }) => ({
                        Component: MembreAttachmentsTab,
                      })),
                    path: ROUTE_PATHS.TRANSPARENCES.DETAIL_SESSION_GDS_ATTACHMENTS,
                  },
                ],
                lazy: () =>
                  import('@/pages/rapports/MembreSessionLayout').then(({ MembreSessionLayout }) => ({
                    Component: MembreSessionLayout,
                  })),
                path: ROUTE_PATHS.TRANSPARENCES.DETAIL_SESSION_GDS,
              },
            ],
            lazy: () =>
              import('@/pages/spaces/membre/MembreContentLayout').then(({ MembreContentLayout }) => ({
                Component: MembreContentLayout,
              })),
          },
          {
            lazy: () =>
              import('@/pages/rapports/RapportOverviewPage').then(({ default: RapportOverviewPage }) => ({
                Component: RapportOverviewPage,
              })),
            path: ROUTE_PATHS.TRANSPARENCES.DETAILS_RAPPORTS,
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
            path: ROUTE_PATHS.MEMBRE.MAGISTRAT_SEARCH,
          },
          {
            lazy: () =>
              import('@/pages/magistrats/MagistratDetailsPage').then(({ MagistratDetailsPage }) => ({
                Component: MagistratDetailsPage,
              })),
            path: ROUTE_PATHS.MEMBRE.MAGISTRAT_DETAILS,
          },
          {
            loader: redirectToMembreMagistratDetails,
            path: ROUTE_PATHS.TRANSPARENCES.MAGISTRAT_DETAILS,
          },
          {
            children: veilleDesPostesRoutes(ROUTE_PATHS.TRANSPARENCES.CSM),
            loader: roleGuard(AUTHORIZED_ROLES.CSM_MEMBRE),
          },
        ],
        loader: roleGuard(AUTHORIZED_ROLES.MEMBRE),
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
          { loader: redirectFromGdsPath, path: LEGACY_GDS_MEMBRES_PATH },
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
                    `${ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING}${new URL(request.url).search}`,
                  ),
              },
              {
                lazy: () =>
                  import('@/pages/appels-a-candidatures/AppelsACandidaturesTab').then(
                    ({ OngoingAppelsACandidaturesTab }) => ({ Component: OngoingAppelsACandidaturesTab }),
                  ),
                path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING,
              },
              {
                lazy: () =>
                  import('@/pages/appels-a-candidatures/AppelsACandidaturesTab').then(
                    ({ PastAppelsACandidaturesTab }) => ({ Component: PastAppelsACandidaturesTab }),
                  ),
                path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_PAST,
              },
              {
                lazy: () =>
                  import('@/pages/appels-a-candidatures/AppelsACandidaturesTab').then(
                    ({ UnrecognisedEmailsAppelsACandidaturesTab }) => ({
                      Component: UnrecognisedEmailsAppelsACandidaturesTab,
                    }),
                  ),
                loader: roleGuard(AUTHORIZED_ROLES.NONE),
                path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_UNRECOGNISED_EMAILS,
              },
            ],
            lazy: () =>
              import('@/pages/appels-a-candidatures/AppelsACandidaturesPage').then(
                ({ AppelsACandidaturesPage }) => ({ Component: AppelsACandidaturesPage }),
              ),
            path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES,
          },
          {
            lazy: () =>
              import('@/pages/appels-a-candidatures/AppelACandidaturesDetailsPage').then(
                ({ AppelACandidaturesDetailsPage }) => ({ Component: AppelACandidaturesDetailsPage }),
              ),
            path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DETAILS,
          },
          {
            lazy: () =>
              import('@/pages/appels-a-candidatures/AppelACandidaturesDocumentPage').then(
                ({ AppelACandidaturesDocumentPage }) => ({ Component: AppelACandidaturesDocumentPage }),
              ),
            path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DOCUMENT,
          },
          {
            lazy: () =>
              import('@/pages/appels-a-candidatures/AppelACandidaturesDocumentTextPage').then(
                ({ AppelACandidaturesDocumentTextPage }) => ({
                  Component: AppelACandidaturesDocumentTextPage,
                }),
              ),
            path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DOCUMENT_TEXT,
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
              import('@/pages/membres/MembreListPage').then(({ MembreListPage }) => ({
                Component: MembreListPage,
              })),
            path: ROUTE_PATHS.SG.MANAGE_MEMBRES,
          },
          {
            lazy: () =>
              import('@/pages/membres/DetailsMembrePage').then(({ DetailsMembrePage }) => ({
                Component: DetailsMembrePage,
              })),
            path: ROUTE_PATHS.SG.MANAGE_SINGLE_MEMBRE,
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
                  import('@/pages/documents/ordre-du-jour/OrdreDuJourUpdatePropositionsPage').then(
                    ({ OrdreDuJourUpdatePropositionsPage }) => ({
                      Component: OrdreDuJourUpdatePropositionsPage,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_UPDATE_PROPOSITIONS,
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
                  import('@/pages/documents/proces-verbal/ProcesVerbalPage').then(
                    ({ CreateOrUpdateProcesVerbalPage }) => ({
                      Component: CreateOrUpdateProcesVerbalPage,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.PROCES_VERBAL_NEW,
              },
              {
                lazy: () =>
                  import('@/pages/documents/proces-verbal/ProcesVerbalPage').then(
                    ({ CreateOrUpdateProcesVerbalPage }) => ({
                      Component: CreateOrUpdateProcesVerbalPage,
                    }),
                  ),
                path: ROUTE_PATHS.SG.GDS.PROCES_VERBAL_UPDATE,
              },
              {
                lazy: () =>
                  import('@/pages/documents/proces-verbal/ProcesVerbalPreviewPage').then(
                    ({ ProcesVerbalPreviewPage }) => ({ Component: ProcesVerbalPreviewPage }),
                  ),
                path: ROUTE_PATHS.SG.GDS.PROCES_VERBAL_PREVIEW,
              },
              {
                lazy: () =>
                  import('@/pages/documents/proces-verbal/ProcesVerbalEditPage').then(
                    ({ ProcesVerbalEditPage }) => ({ Component: ProcesVerbalEditPage }),
                  ),
                path: ROUTE_PATHS.SG.GDS.PROCES_VERBAL_EDIT,
              },
            ],
            lazy: () =>
              import('@/pages/documents/proces-verbal/ProcesVerbalLayout').then(({ ProcesVerbalLayout }) => ({
                Component: ProcesVerbalLayout,
              })),
          },
          {
            children: [
              {
                children: [
                  {
                    lazy: () =>
                      import('@/pages/documents/notices-de-restitution/NoticesDeRestitutionTabOrdresDuJour').then(
                        ({ NoticesDeRestitutionTabOrdresDuJour }) => ({
                          Component: NoticesDeRestitutionTabOrdresDuJour,
                        }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_ORDRES_DU_JOUR,
                  },
                  {
                    loader: () => redirect(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_RESTITUE),
                    path: '/secretariat-general/restitutions/passees',
                  },
                  {
                    lazy: () =>
                      import('@/pages/documents/notices-de-restitution/NoticesDeRestitutionTabRestitue').then(
                        ({ NoticesDeRestitutionTabRestitue }) => ({
                          Component: NoticesDeRestitutionTabRestitue,
                        }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_RESTITUE,
                  },
                  {
                    lazy: () =>
                      import('@/pages/documents/notices-de-restitution/NoticesDeRestitutionTabARestituer').then(
                        ({ NoticesDeRestitutionTabARestituer }) => ({
                          Component: NoticesDeRestitutionTabARestituer,
                        }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_A_RESTITUER,
                  },
                ],
                lazy: () =>
                  import('@/pages/documents/notices-de-restitution/NoticesDeRestitutionTabsPage').then(
                    ({ NoticesDeRestitutionTabsPage }) => ({
                      Component: NoticesDeRestitutionTabsPage,
                    }),
                  ),
              },
              {
                lazy: () =>
                  import('@/pages/documents/notices-de-restitution/NoticeDeRestitutionUpsertPage').then(
                    ({ NoticeDeRestitutionUpsertPage }) => ({ Component: NoticeDeRestitutionUpsertPage }),
                  ),
                path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_NEW,
              },
              {
                children: [
                  {
                    lazy: () =>
                      import('@/pages/documents/notices-de-restitution/NoticeDeRestitutionUpsertPage').then(
                        ({ NoticeDeRestitutionUpsertPage }) => ({ Component: NoticeDeRestitutionUpsertPage }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_UPDATE,
                  },
                  {
                    lazy: () =>
                      import('@/pages/documents/notices-de-restitution/NoticeDeRestitutionPreviewPage').then(
                        ({ NoticeDeRestitutionPreviewPage }) => ({
                          Component: NoticeDeRestitutionPreviewPage,
                        }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_PREVIEW,
                  },
                  {
                    lazy: () =>
                      import('@/pages/documents/notices-de-restitution/NoticeDeRestitutionEditPage').then(
                        ({ NoticeDeRestitutionEditPage }) => ({ Component: NoticeDeRestitutionEditPage }),
                      ),
                    path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_EDIT,
                  },
                ],
                lazy: () =>
                  import('@/pages/documents/notices-de-restitution/NoticeDeRestitutionLayout').then(
                    ({ NoticeDeRestitutionLayout }) => ({ Component: NoticeDeRestitutionLayout }),
                  ),
              },
            ],
            lazy: () =>
              import('@/pages/documents/notices-de-restitution/NoticesDeRestitutionLayout').then(
                ({ NoticesDeRestitutionLayout }) => ({
                  Component: NoticesDeRestitutionLayout,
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
