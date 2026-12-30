import { generatePath, redirect } from 'react-router';

export const SIDE_PANEL_PROPOSITION_PARAM = 'dossier';

export const ROUTE_PATHS = {
  ACCESSIBILITY: '/accessibilite',
  ACCOUNT: '/mon-compte',
  ADMIN: {
    ACTION_LOG: '/admin/journal',
    API_CLIENTS: '/admin/clients-api',
    DETAILS_JOB: '/admin/ingestions/:jobId',
    FEEDBACKS: '/admin/retours',
    FEEDBACKS_STATUS: '/admin/retours/:status',
    HELP: '/admin/aide',
    INGEST_LOLFI: '/admin/lolfi',
    LIST_JOBS: '/admin/ingestions',
    ROOT: '/admin',
    SURVEYS: '/admin/avis',
    USERS: '/admin/utilisateurs',
    USER_DETAIL: '/admin/utilisateurs/:userId',
  },
  HELP: '/aide',
  LOGIN: '/login',
  MEMBRE: {
    MAGISTRAT_DETAILS: '/magistrats/:magistratId',
    MAGISTRAT_SEARCH: '/magistrats',
  },
  REDIRECT_MAGISTRAT_LOLFI: '/session/:sessionId/dossier/:propositionId/lolfi-magistrat',
  SG: {
    CSM: {
      APPELS_A_CANDIDATURES: '/secretariat-general/csm/appels-a-candidature',
      APPELS_A_CANDIDATURES_DETAILS: '/secretariat-general/csm/appels-a-candidature/:appelId',
      APPELS_A_CANDIDATURES_DOCUMENT: '/secretariat-general/csm/appels-a-candidature/:appelId/document',
      APPELS_A_CANDIDATURES_DOCUMENT_TEXT:
        '/secretariat-general/csm/appels-a-candidature/:appelId/document/texte',
      APPELS_A_CANDIDATURES_ONGOING: '/secretariat-general/csm/appels-a-candidature/en-cours',
      APPELS_A_CANDIDATURES_PAST: '/secretariat-general/csm/appels-a-candidature/passes',
      APPELS_A_CANDIDATURES_UNRECOGNISED_EMAILS:
        '/secretariat-general/csm/appels-a-candidature/adresses-a-rattacher',
      ROOT: '/secretariat-general/csm',
      SELECTION_PROCESS: '/secretariat-general/csm/processus-de-selection',
      VEILLE_DES_POSTES: '/secretariat-general/csm/veille-des-postes',
      VEILLE_DES_POSTES_COURS_D_APPEL: '/secretariat-general/csm/veille-des-postes/cours-d-appel',
      VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER:
        '/secretariat-general/csm/veille-des-postes/cours-d-appel/:juridictionId/vivier',
      VEILLE_DES_POSTES_COUR_DE_CASSATION: '/secretariat-general/csm/veille-des-postes/cour-de-cassation',
      VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBER_VIVIER:
        '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/:chamber/vivier',
      VEILLE_DES_POSTES_COUR_DE_CASSATION_FONCTION:
        '/secretariat-general/csm/veille-des-postes/cour-de-cassation/:fonction',
      VEILLE_DES_POSTES_COUR_DE_CASSATION_POSTE_PROFILE_VIVIER:
        '/secretariat-general/csm/veille-des-postes/cour-de-cassation/:fonction/postes-profiles/:posteProfileId/vivier',
      VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER:
        '/secretariat-general/csm/veille-des-postes/cour-de-cassation/:fonction/vivier',
      VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES:
        '/secretariat-general/csm/veille-des-postes/tribunaux-judiciaires',
      VEILLE_DES_POSTES_TRIBUNAL_JUDICIAIRE_VIVIER:
        '/secretariat-general/csm/veille-des-postes/tribunaux-judiciaires/:juridictionId/vivier',
    },
    DASHBOARD: '/secretariat-general',
    GDS: {
      ARCHIVED_SESSIONS: '/secretariat-general/gds/archives/sessions',
      FOLLOWED_UP_OBSERVATIONS: '/secretariat-general/gds/suivi-des-observations',
      FOLLOWED_UP_OBSERVATIONS_PARQUET: '/secretariat-general/gds/suivi-des-observations/parquet',
      FOLLOWED_UP_OBSERVATIONS_SIEGE: '/secretariat-general/gds/suivi-des-observations/siege',
      MANAGE_SESSION: '/secretariat-general/gds/sessions',
      NOTICES_DE_RESTITUTION_A_RESTITUER: '/secretariat-general/gds/restitutions/a-restituer',
      NOTICES_DE_RESTITUTION_EDIT:
        '/secretariat-general/gds/restitutions/:noticeDeRestitutionId/validation/edition',
      NOTICES_DE_RESTITUTION_NEW: '/secretariat-general/gds/restitutions/nouvelle-notice',
      NOTICES_DE_RESTITUTION_ORDRES_DU_JOUR: '/secretariat-general/gds/restitutions/ordres-du-jour',
      NOTICES_DE_RESTITUTION_PREVIEW:
        '/secretariat-general/gds/restitutions/:noticeDeRestitutionId/validation',
      NOTICES_DE_RESTITUTION_RESTITUE: '/secretariat-general/gds/restitutions/restituees',
      NOTICES_DE_RESTITUTION_UPDATE: '/secretariat-general/gds/restitutions/:noticeDeRestitutionId',
      OBSERVATION_DETAILS:
        '/secretariat-general/gds/session/:sessionId/dossiers/:propositionId/observations/:observationId',
      ORDRE_DU_JOUR_EDIT:
        '/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/validation/edition',
      ORDRE_DU_JOUR_NEW: '/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour',
      ORDRE_DU_JOUR_PREVIEW:
        '/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/validation',
      ORDRE_DU_JOUR_UPDATE_METADATA:
        '/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/metadonnees',
      ORDRE_DU_JOUR_UPDATE_PROPOSITIONS:
        '/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/dossiers',
      PROCES_VERBAL_EDIT:
        '/secretariat-general/gds/session/:sessionId/docs/pv/:procesVerbalId/validation/edition',
      PROCES_VERBAL_NEW: '/secretariat-general/gds/session/:sessionId/docs/pv',
      PROCES_VERBAL_PREVIEW: '/secretariat-general/gds/session/:sessionId/docs/pv/:procesVerbalId/validation',
      PROCES_VERBAL_UPDATE: '/secretariat-general/gds/session/:sessionId/docs/pv/:procesVerbalId',
      ROOT: '/secretariat-general/gds',
      SESSION_ID: '/secretariat-general/gds/session/:sessionId',
      SESSION_ID_ATTACHMENTS: '/secretariat-general/gds/session/:sessionId/pieces-jointes',
      SESSION_ID_AUDITIONS: '/secretariat-general/gds/session/:sessionId/auditions',
      SESSION_ID_COMMENT: '/secretariat-general/gds/session/:sessionId/commentaire',
      SESSION_ID_DOCUMENTS: '/secretariat-general/gds/session/:sessionId/documents',
      SESSION_ID_MISSING_EVALUATIONS: '/secretariat-general/gds/session/:sessionId/evaluations-manquantes',
      SESSION_ID_OBSERVATIONS: '/secretariat-general/gds/session/:sessionId/observations',
    },
    MAGISTRAT_DETAILS: '/secretariat-general/magistrats/:magistratId',
    MAGISTRAT_SEARCH: '/secretariat-general/magistrats',
    MANAGE_MEMBRES: '/secretariat-general/membres',
    MANAGE_SINGLE_MEMBRE: '/secretariat-general/membres/:userId',
  },
  SURVEY: '/avis',
  SYNTHESE: '/session/:sessionId/dossier/:propositionId/synthese',
  TRANSPARENCES: {
    ARCHIVED_SESSIONS: '/transparences/archives/sessions',
    CSM: {
      VEILLE_DES_POSTES: '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes',
      VEILLE_DES_POSTES_COURS_D_APPEL:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cours-d-appel',
      VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cours-d-appel/:juridictionId/vivier',
      VEILLE_DES_POSTES_COUR_DE_CASSATION:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation',
      VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBER_VIVIER:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/:chamber/vivier',
      VEILLE_DES_POSTES_COUR_DE_CASSATION_FONCTION:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/:fonction',
      VEILLE_DES_POSTES_COUR_DE_CASSATION_POSTE_PROFILE_VIVIER:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/:fonction/postes-profiles/:posteProfileId/vivier',
      VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/:fonction/vivier',
      VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/tribunaux-judiciaires',
      VEILLE_DES_POSTES_TRIBUNAL_JUDICIAIRE_VIVIER:
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/tribunaux-judiciaires/:juridictionId/vivier',
    },
    DASHBOARD: '/transparences',
    DETAILS_RAPPORTS: '/transparences/pouvoir-de-proposition-du-garde-des-sceaux/rapports/:id',
    DETAIL_SESSION_GDS: `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId`,
    DETAIL_SESSION_GDS_ATTACHMENTS: `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/pieces-jointes`,
    DETAIL_SESSION_GDS_AUDITIONS: `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/auditions`,
    MAGISTRAT_DETAILS: '/transparences/pouvoir-de-proposition-du-garde-des-sceaux/magistrats/:magistratId',
    OBSERVATION_DETAILS:
      '/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/dossiers/:propositionId/observations/:observationId',
  },
} as const;

/** the spaces a GDS session is read from: the secretariat's and the membres' */
export const SESSION_SPACES = {
  SG: { archivedSessions: ROUTE_PATHS.SG.GDS.ARCHIVED_SESSIONS, session: ROUTE_PATHS.SG.GDS.SESSION_ID },
  TRANSPARENCES: {
    archivedSessions: ROUTE_PATHS.TRANSPARENCES.ARCHIVED_SESSIONS,
    session: ROUTE_PATHS.TRANSPARENCES.DETAIL_SESSION_GDS,
  },
} as const;
export type SessionSpace = keyof typeof SESSION_SPACES;

/** the home of the membres on its CSM tab */
export const MEMBRE_CSM_HOME_PATH = `${ROUTE_PATHS.TRANSPARENCES.DASHBOARD}?pouvoir=csm`;

/** the veille des postes is read from both spaces too */
export type VeilleDesPostesPaths = typeof ROUTE_PATHS.SG.CSM | typeof ROUTE_PATHS.TRANSPARENCES.CSM;

type RoutePath = typeof ROUTE_PATHS;

export type FondationPath<Node = RoutePath> = Node extends string ? Node : FondationPath<Node[keyof Node]>;

export const getNewOrdreDuJourPath = (sessionId: string): string =>
  generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_NEW, { sessionId });

export const getSessionPath = (props: { context: 'sg' | 'membre'; sessionId: string }) =>
  generatePath(SESSION_SPACES[props.context === 'sg' ? 'SG' : 'TRANSPARENCES'].session, {
    sessionId: props.sessionId,
  });

export const getGdsRapportPath = (id: string) => {
  return generatePath(ROUTE_PATHS.TRANSPARENCES.DETAILS_RAPPORTS, { id });
};

export const openedPropositionSearch = (propositionId: string): string =>
  `?${new URLSearchParams({ [SIDE_PANEL_PROPOSITION_PARAM]: propositionId })}`;

/** the propositions list a rapport was opened from: going back keeps its filters */
export type FromPropositionsListState = { propositionsListSearch: string };

function isFromPropositionsList(state: unknown): state is FromPropositionsListState {
  return typeof (state as Partial<FromPropositionsListState> | null)?.propositionsListSearch === 'string';
}

export const backToPropositionsListSearch = (state: unknown, propositionId: string): string => {
  const params = new URLSearchParams(isFromPropositionsList(state) ? state.propositionsListSearch : '');
  params.set(SIDE_PANEL_PROPOSITION_PARAM, propositionId);
  return `?${params}`;
};

export const getObservationDetailsPath = (props: {
  context: 'sg' | 'membre';
  observationId: string;
  propositionId: string;
  sessionId: string;
}) => {
  const { observationId, propositionId, sessionId } = props;
  if (props.context === 'membre') {
    return generatePath(ROUTE_PATHS.TRANSPARENCES.OBSERVATION_DETAILS, {
      observationId,
      propositionId,
      sessionId,
    });
  }

  return generatePath(ROUTE_PATHS.SG.GDS.OBSERVATION_DETAILS, {
    observationId,
    propositionId,
    sessionId,
  });
};

// TODO: remove once the old membre URL has faded from bookmarks and shared links
export const redirectToMembreMagistratDetails = ({ params }: { params: { magistratId?: string } }) =>
  redirect(getMagistratDetailsPath({ context: 'membre', magistratId: params.magistratId ?? '' }));

export const getMagistratDetailsPath = (props: { context: 'sg' | 'membre'; magistratId: string }) => {
  if (props.context === 'membre') {
    return generatePath(ROUTE_PATHS.MEMBRE.MAGISTRAT_DETAILS, { magistratId: props.magistratId });
  }

  return generatePath(ROUTE_PATHS.SG.MAGISTRAT_DETAILS, { magistratId: props.magistratId });
};

/**
 * the GDS pages lived right under the secretariat's space before the home offered both pouvoirs de proposition
 * TODO: remove once these URLs have faded from bookmarks and mails
 */
export const LEGACY_GDS_PATHS = [
  '/secretariat-general/archives/*',
  '/secretariat-general/restitutions/*',
  '/secretariat-general/session/*',
  '/secretariat-general/sessions',
  '/secretariat-general/suivi-des-observations',
] as const;

export const redirectToGdsPath = ({ request }: { request: Request }) => {
  const { pathname, search } = new URL(request.url);
  return redirect(`${ROUTE_PATHS.SG.GDS.ROOT}${pathname.slice(ROUTE_PATHS.SG.DASHBOARD.length)}${search}`);
};

/**
 * the membres' pages lived under the GDS before both pouvoirs de proposition shared them
 * TODO: remove once these URLs have faded from bookmarks
 */
export const LEGACY_GDS_MEMBRES_PATH = '/secretariat-general/gds/membres/*';

export const redirectFromGdsPath = ({ request }: { request: Request }) => {
  const { pathname, search } = new URL(request.url);
  return redirect(`${ROUTE_PATHS.SG.DASHBOARD}${pathname.slice(ROUTE_PATHS.SG.GDS.ROOT.length)}${search}`);
};
