import { type Client, createClient, createConfig } from './generated/api/client/index.ts';
import * as api from './generated/api/sdk.ts';

type RemoveNever<T> = {
  [K in keyof T as [T[K]] extends [never] ? never : K]: T[K];
};
type RemoveEmpty<T> = T extends Record<string, never> ? never : T;
type Complement<T, U> = RemoveEmpty<
  RemoveNever<{
    [K in keyof T]: RemoveEmpty<{
      [KK in keyof T[K] as K extends keyof U ? (KK extends keyof U[K] ? never : KK) : KK]: T[K][KK];
    }>;
  }>
>;

export type TestSteps = typeof api & { ['@client']: Client; ['@user']: { id: string } | undefined };
export type TestStepsMembre = Pick<TestSteps, '@client' | '@user' | 'archivedSessions' | 'files' | 'rapports'> & {
  auth: Pick<(typeof api)['auth'], 'introspectSession' | 'logout'>;
  feedbacks: Pick<TestSteps['feedbacks'], 'sendFeedback'>;
  help: Pick<TestSteps['help'], 'detailHelpPage' | 'detailReaderHelpPage'>;
  membres: Pick<
    TestSteps['membres'],
    | 'listMembreSessionRapports'
    | 'listMembreSessions'
    | 'searchPropositionMembresRapport'
    | 'writePropositionMembreMemo'
  >;
  news: TestSteps['news'];
  observations: Pick<
    TestSteps['observations'],
    | 'attachMembreCommentScreenshots'
    | 'getObservationDetails'
    | 'getObservationAttachmentUrl'
    | 'listObservations'
    | 'writeMembreComment'
  >;
  surveys: Pick<TestSteps['surveys'], 'answerSurvey' | 'findSurvey'>;
  syntheses: Pick<TestSteps['syntheses'], 'detailSynthese' | 'generateAttachmentPublicUrl'>;
  veilleDesPostes: Pick<
    TestSteps['veilleDesPostes'],
    | 'findJuridictionComment'
    | 'findPosteComment'
    | 'findVacancePoste'
    | 'listPremiersPresidentsCourDAppel'
    | 'listMagistratsCourDeCassation'
    | 'listVivierOfCourDeCassation'
    | 'listVivierOfJuridiction'
    | 'listPresidentsTribunalJudiciaire'
  >;
};

export type TestStepsAdmin = Omit<TestSteps, 'membres'> & {
  membres: Omit<
    (typeof api)['membres'],
    'listMembreSessionRapports' | 'listMembreSessions' | 'writePropositionMembreMemo'
  >;
};

// an intersection merges the keys of a namespace: one narrowed below must first leave the complement
export type TestStepsAgent = Omit<
  Complement<TestSteps, TestStepsMembre>,
  'actionLogs' | 'administration' | 'auth' | 'feedbacks' | 'help' | 'ingest' | 'jobs' | 'magistrats' | 'surveys'
> & {
  archivedSessions: TestSteps['archivedSessions'];
  auth: Omit<
    (typeof api)['auth'],
    'callback' | 'impersonate' | 'listOpenIdProviders' | 'login' | 'prepareOpenIdRequest'
  >;
  feedbacks: TestStepsMembre['feedbacks'];
  files: TestSteps['files'];
  help: TestStepsMembre['help'];
  magistrats: Omit<
    TestSteps['magistrats'],
    | 'attachUnrecognisedMagistratEmail'
    | 'detachMagistratEmail'
    | 'dismissUnrecognisedMagistratEmail'
    | 'listUnrecognisedMagistratEmails'
  >;
  news: TestStepsMembre['news'];
  observations: TestSteps['observations'];
  syntheses: Pick<TestSteps['syntheses'], 'detailSynthese'>;
  surveys: Omit<TestSteps['surveys'], 'listSurveysAsExcel'>;
  veilleDesPostes: TestSteps['veilleDesPostes'];
  ['@user']: TestSteps['@user'];
};

function createSdk(client: Client, user?: { id: string }): TestSteps {
  return new Proxy(api as TestSteps, {
    get(target, property, receiver) {
      if (property === '@client') return client;
      if (property === '@user') return user;

      const ns = Reflect.get(target, property, receiver);
      if (!ns) return ns;

      return new Proxy(ns as object, {
        get(subTarget, subProperty, subReceiver) {
          const fn = Reflect.get(subTarget, subProperty, subReceiver);
          if (typeof fn !== 'function') return fn;

          return (opts: object = {}) => fn({ client, ...opts });
        },
      });
    },
  });
}

export function makeStepsFixtures(
  options: Partial<{ baseUrl: string; cookies: string[]; impersonationId: string; user: { id: string } }> = {},
): TestSteps {
  const headers = { 'X-Impersonation-Id': options.impersonationId, cookie: options.cookies };
  return createSdk(createClient(createConfig({ baseUrl: options.baseUrl, headers })), options.user);
}

export function makeHttpClient(baseUrl: string): Client {
  return createClient(createConfig({ baseUrl }));
}
