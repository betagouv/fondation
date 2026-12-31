// oxlint-disable no-console
import type { TestSteps } from '../steps.ts';
import { type Accounts, logIn, openAccounts } from './accounts.ts';
import { FictitiousAppels } from './appels.ts';
import { planAuditions } from './auditions.ts';
import { CandidatSite } from './candidat-site.ts';
import { SeanceDocs } from './docs.ts';
import { writeMagistratContacts } from './magistrats.ts';
import { writeMembreExclusions } from './membres.ts';
import { writeObservations } from './observations.ts';
import {
  affect,
  annotateDossiers,
  closeObservationsIn,
  defineIssue,
  describeSession,
  findSession,
  importLodamSession,
  publishAffectations,
  type Session,
  writeMemo,
  writeRapports,
  writeSyntheses,
} from './sessions.ts';
import { findNominatedMagistrat, writeVeilleDesPostes } from './veille.ts';

const ALLOWED_HOSTS = ['localhost', '127.0.0.1', 'fondation-api-staging.osc-secnum-fr1.scalingo.io'];
const LOOPBACK_IPS = ['127.0.0.1', '::1'];

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing`);

  return value;
}

/** the production holds real magistrats: only the hosts named here are written to */
function allowedBaseUrl(): string {
  const url = new URL(process.env.API_URL ?? 'http://localhost:3000');
  if (!ALLOWED_HOSTS.includes(url.hostname)) throw new Error(`${url.hostname} is neither local nor staging`);

  return url.origin;
}

function magistratsOf({ propositions }: Session): { id: string }[] {
  const ids = new Set(propositions.flatMap(({ content }) => content.detectedMagistratId ?? []));
  return [...ids].map((id) => ({ id }));
}

async function writeArchivedSession({ agent, membresSiege }: Accounts, docs: SeanceDocs): Promise<void> {
  const session = await findSession(agent.steps, 'Transparence de mobilité', 'SIEGE');
  const path = { sessionId: session.id };
  await agent.steps.sessions.validateSession({ path, throwOnError: true });
  await affect(agent.steps, session, session.propositions, membresSiege);
  await publishAffectations(agent.steps, session);
  await writeRapports(session, membresSiege);

  const [defavorable, ...favorables] = session.propositions;
  await defineIssue(agent.steps, session, favorables, 'AVIS_CONFORME_OU_FAVORABLE');
  await defineIssue(
    agent.steps,
    session,
    [defavorable!],
    'AVIS_NON_CONFORME_OU_DEFAVORABLE',
    'Expérience insuffisante.',
  );

  const seance = { seanceInDays: -40, status: 'VALIDATED' } as const;
  const ordreDuJourId = await docs.ordreDuJour(session, session.propositions, seance);
  await docs.notice(ordreDuJourId, { ...seance, status: 'RESTITUEE' });
  await docs.procesVerbal(session, ordreDuJourId, seance);
  await agent.steps.sessions.archiveSession({ path, throwOnError: true });
}

/** every state a dossier goes through, on the session the secretariat works on the most */
async function writeOngoingSession({ agent, membresSiege }: Accounts, docs: SeanceDocs): Promise<void> {
  const { steps } = agent;
  const session = await findSession(steps, "Transparence d'automne", 'SIEGE');
  await steps.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });
  await closeObservationsIn(steps, session, -20);
  await describeSession(steps, session, 'La formation remercie la DSJ des compléments transmis avant la séance.');
  await affect(steps, session, session.propositions.slice(0, 90), membresSiege);
  await publishAffectations(steps, session);

  const { propositions } = await findSession(steps, "Transparence d'automne", 'SIEGE');
  await annotateDossiers(steps, session, { membres: membresSiege, propositions: propositions.slice(0, 9) });
  await writeSyntheses(steps, session, { membres: membresSiege, propositions: propositions.slice(9, 11) });
  await writeRapports(session, membresSiege);
  await writeMemo(session, membresSiege[0]!);

  const observants = magistratsOf(await findSession(steps, "Transparence d'automne", 'PARQUET'));
  const observation = await writeObservations(steps, session, {
    magistrats: observants,
    membre: membresSiege[0]!,
    propositions: propositions.slice(60, 64),
    receivedDaysAgo: 25,
  });
  const auditionable = propositions.slice(65, 90).filter(({ canScheduleAudition }) => canScheduleAudition);
  await planAuditions(steps, session, { observation, propositions: auditionable.slice(0, 4) });

  const restituees = propositions.slice(0, 12);
  const aRestituer = propositions.slice(12, 24);
  const changed = propositions.slice(24, 30);
  const draft = propositions.slice(30, 40);
  await defineIssue(steps, session, [...restituees, ...aRestituer, ...changed], 'AVIS_CONFORME_OU_FAVORABLE');
  for (const [index, [issue, comment]] of (
    [
      ['AVIS_NON_CONFORME_OU_DEFAVORABLE', 'Le profil ne correspond pas aux besoins de la juridiction.'],
      ['SURSIS_A_STATUER', "Dans l'attente des conclusions de l'inspection."],
      ['RETRAIT', 'Proposition retirée par le garde des Sceaux.'],
      ['DESISTEMENT', 'Le magistrat renonce au poste.'],
      ['ATTENTE_COMPLEMENT_DSJ', 'Fiche de juridiction demandée.'],
    ] as const
  ).entries()) {
    await defineIssue(steps, session, [restituees[7 + index]!, draft[index]!], issue, comment);
  }

  const [pending] = changed;
  await defineIssue(steps, session, [pending!], 'SURSIS_A_STATUER', 'Nouvelle pièce attendue.');

  const past = await docs.ordreDuJour(session, restituees, { seanceInDays: -14, status: 'DRAFT' });
  await docs.retouchOrdreDuJour(past);
  await steps.docs.validateOrdreDuJour({ path: { ordreDuJourId: past }, throwOnError: true });
  await docs.notice(past, { absentMembres: [membresSiege[2]!.id], seanceInDays: -14, status: 'RESTITUEE' });
  await docs.procesVerbal(session, past, { seanceInDays: -14, status: 'VALIDATED' });

  const next = await docs.ordreDuJour(session, aRestituer, { seanceInDays: -1, status: 'VALIDATED' });
  await docs.notice(next, { seanceInDays: -1, status: 'VALIDATED' });
  await docs.procesVerbal(session, next, { seanceInDays: -1, status: 'DRAFT' });

  const outdated = await docs.ordreDuJour(session, changed, { seanceInDays: -7, status: 'VALIDATED' });
  await docs.notice(outdated, { seanceInDays: -7, status: 'DRAFT' });
  await docs.procesVerbal(session, outdated, { seanceInDays: -7, status: 'VALIDATED' });
  // sends the ordre du jour back to draft, while the procès-verbal stays validated and tells what changed since
  await defineIssue(steps, session, [pending!], 'AVIS_CONFORME_OU_FAVORABLE');
  await affect(steps, session, [pending!], membresSiege.slice(2));
  await publishAffectations(steps, session);

  await docs.ordreDuJour(session, draft, { seanceInDays: 9, status: 'DRAFT' });
  // these affectations wait for a new version to be published
  await affect(steps, session, session.propositions.slice(90, 100), membresSiege);

  await writeMembreExclusions(steps, { deporte: membresSiege[1]!, membre: membresSiege[0]!, propositions });
}

/** neither validated nor published yet, and still open to the observations */
async function writeSessionInPreparation({ agent: { steps }, membresParquet, membresSiege }: Accounts): Promise<void> {
  const parquet = await findSession(steps, 'Transparence de décembre', 'PARQUET');
  const siege = await findSession(steps, 'Transparence de décembre', 'SIEGE');
  for (const session of [parquet, siege]) await closeObservationsIn(steps, session, 21);

  await affect(steps, siege, siege.propositions.slice(0, 12), membresSiege);
  await affect(steps, parquet, parquet.propositions.slice(0, 8), membresParquet);
  await writeObservations(steps, siege, {
    magistrats: magistratsOf(parquet),
    propositions: siege.propositions.slice(0, 4),
    receivedDaysAgo: 3,
  });
}

/** validated with no affectation yet: its screens are empty */
async function writeEmptySession({ agent: { steps } }: Accounts): Promise<void> {
  const { id } = await findSession(steps, 'Transparence des recrutements', 'SIEGE');
  await steps.sessions.validateSession({ path: { sessionId: id }, throwOnError: true });
}

/** throws on a second run: its data would come twice */
async function assertFirstRun(admin: TestSteps): Promise<void> {
  const { data } = await admin.sessions.listSessionsOfTypeGardeDesSceaux({
    query: { search: 'Transparence importée de Lodam' },
    throwOnError: true,
  });
  if (data.totalCount > 0)
    throw new Error('The fictitious data is already there: empty the base and import LOLFI first');
}

const baseUrl = allowedBaseUrl();
const admin = await logIn(baseUrl, { email: required('ADMIN_EMAIL'), password: required('ADMIN_PASSWORD') });
await assertFirstRun(admin);

const accounts = await openAccounts(baseUrl, admin);
const docs = await SeanceDocs.signedBy(accounts.agent.steps, {
  president: accounts.presidentSiege,
  secretaireGeneral: accounts.secretaireGeneral,
});
const parquet = await findSession(admin, "Transparence d'été", 'PARQUET');
const siege = await findSession(admin, "Transparence d'été", 'SIEGE');

for (const [label, write] of [
  ['Session created from Lodam', () => importLodamSession(admin)],
  ['Archived session', () => writeArchivedSession(accounts, docs)],
  ['Session under way', () => writeOngoingSession(accounts, docs)],
  ['Session in preparation', () => writeSessionInPreparation(accounts)],
  ['Session without affectation', () => writeEmptySession(accounts)],
  ['Veille des postes', () => writeVeilleDesPostes(accounts.agent.steps)],
  [
    'Appels à candidatures and magistrats',
    () =>
      CandidatSite.open(
        { admin, allowedIps: process.env.MY_IP ? [process.env.MY_IP] : LOOPBACK_IPS, baseUrl },
        async (site) => {
          const nominated = await findNominatedMagistrat(accounts.agent.steps);
          await new FictitiousAppels(admin, accounts.agent.steps, site).write(magistratsOf(siege), nominated);
          await writeMagistratContacts(admin, site, magistratsOf(parquet));
        },
      ),
  ],
] as const) {
  const startedAt = Date.now();
  await write();
  console.log(`${label}: ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
}
