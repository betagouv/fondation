import { readFile } from 'node:fs/promises';

import type { DefineIssuePropositionsDto, PaginatedPropositions } from '../generated/api/types.ts';
import type { TestSteps } from '../steps.ts';
import { isoDate } from '../utils/date.ts';
import { attachmentForm } from '../utils/proposition-attachment.ts';
import type { Account } from './accounts.ts';
import { isoDayFromToday } from './dates.ts';
import { pdf } from './files.ts';

type Formation = 'PARQUET' | 'SIEGE';
type Issue = NonNullable<DefineIssuePropositionsDto['issue']>;

export type Proposition = PaginatedPropositions['items'][number];
export type Session = { id: string; propositions: Proposition[] };

export async function findSession(steps: TestSteps, name: string, formation: Formation): Promise<Session> {
  const { data } = await steps.sessions.listSessionsOfTypeGardeDesSceaux({
    query: { formations: [formation], limit: 50, search: name },
    throwOnError: true,
  });
  const session = data.items.find((item) => item.name === name);
  if (!session) throw new Error(`"${name}" (${formation}) is missing: import the fictitious archive first`);

  const { data: propositions } = await steps.sessions.listPropositions({
    path: { sessionId: session.id },
    query: { limit: 200, sortBy: 'propositionNumber' },
    throwOnError: true,
  });
  return { id: session.id, propositions: propositions.items };
}

/** each proposition to a rapporteur in turn, to two of them where the application expects two */
export async function affect(
  steps: TestSteps,
  session: Session,
  propositions: readonly Proposition[],
  membres: readonly Account[],
): Promise<void> {
  await steps.sessions.affectRapporteurs({
    body: {
      items: propositions.map(({ expectedRapporteursCount, id }, index) => ({
        propositionId: id,
        rapporteurIds: Array.from(
          { length: Math.min(expectedRapporteursCount ?? 1, membres.length) },
          (_, rank) => membres[(index + rank) % membres.length]!.id,
        ),
      })),
    },
    path: { sessionId: session.id },
    throwOnError: true,
  });
}

export async function publishAffectations(steps: TestSteps, session: Session): Promise<void> {
  await steps.sessions.publishSessionAffectationsVersion({ path: { sessionId: session.id }, throwOnError: true });
}

export async function defineIssue(
  steps: TestSteps,
  session: Session,
  propositions: readonly { id: string }[],
  issue: Issue,
  comment: string | null = null,
): Promise<void> {
  await steps.sessions.defineIssuePropositions({
    body: { issue, items: propositions.map(({ id }) => ({ comment, propositionId: id })) },
    path: { sessionId: session.id },
    throwOnError: true,
  });
}

export async function describeSession(steps: TestSteps, session: Session, comment: string): Promise<void> {
  const path = { sessionId: session.id };
  await steps.sessions.writeSessionComment({ body: { comment }, path, throwOnError: true });
  await steps.sessions.uploadSessionAttachments({
    body: { files: [pdf('Courrier de saisine'), pdf('Liste des propositions')] },
    path,
    throwOnError: true,
  });
}

/** LOLFI closes the observations a week after the session, which is long past for most */
export async function closeObservationsIn(steps: TestSteps, session: Session, days: number): Promise<void> {
  const path = { sessionId: session.id };
  const { data } = await steps.sessions.detailsSession({ path, throwOnError: true });
  await steps.sessions.updateSession({
    body: {
      date: isoDate(data.date),
      dsjPresentationDate: null,
      dueDate: isoDayFromToday(60),
      name: data.name,
      observationsClosingDate: isoDayFromToday(days),
      posteStartDate: isoDayFromToday(120),
    },
    path,
    throwOnError: true,
  });
}

/** what the secretariat notes on the dossiers of a session under way */
export async function annotateDossiers(
  steps: TestSteps,
  session: Session,
  { membres, propositions }: { membres: readonly Account[]; propositions: readonly Proposition[] },
): Promise<void> {
  const [starred, overseas, profiled, commented, missing, deport, ...others] = propositions;
  const pathOf = ({ id }: Proposition) => ({ propositionId: id, sessionId: session.id });

  await steps.sessions.updatePropositionsPriorites({
    body: {
      items: [
        { priorites: ['ETOILE'], propositionId: starred!.id },
        { priorites: ['ETOILE', 'OUTRE_MER'], propositionId: overseas!.id },
        { priorites: ['PROFILE'], propositionId: profiled!.id },
      ],
    },
    path: { sessionId: session.id },
    throwOnError: true,
  });
  await steps.sessions.updatePropositionComment({
    body: { comment: "Le magistrat demande à rejoindre sa famille. À signaler au rapporteur avant l'audition." },
    path: pathOf(commented!),
    throwOnError: true,
  });
  await steps.sessions.updatePropositionMissingEvaluation({
    body: { missingEvaluation: true },
    path: pathOf(missing!),
    throwOnError: true,
  });
  await steps.sessions.updatePropositionMissingEvaluationComment({
    body: { comment: "L'évaluation de l'année dernière est attendue de la cour d'appel." },
    path: pathOf(missing!),
    throwOnError: true,
  });

  const rapporteurIds = new Set(deport!.rapporteurs.map(({ id }) => id));
  await steps.sessions.updateMembresDeportes({
    body: { membreIds: [membres.find(({ id }) => !rapporteurIds.has(id))!.id] },
    path: pathOf(deport!),
    throwOnError: true,
  });

  for (const [index, [type, name]] of (
    [
      ['FICHE_DE_JURIDICTION', 'Fiche de juridiction'],
      ['NOTE_INTENTION', "Note d'intention"],
      ['AUTRE', 'Lettre de recommandation'],
    ] as const
  ).entries()) {
    await steps.sessions.uploadPropositionAttachments({
      body: { files: [pdf(name)], form: attachmentForm({ type }) },
      path: pathOf(others[index]!),
      throwOnError: true,
    });
  }
}

/** a synthèse shared with two membres with its file, and one its author keeps for now */
export async function writeSyntheses(
  steps: TestSteps,
  session: Session,
  { membres, propositions: [shared, kept] }: { membres: readonly Account[]; propositions: readonly Proposition[] },
): Promise<void> {
  for (const [proposition, content] of [
    [shared!, '<p>Parcours solide et <strong>évaluations élogieuses</strong>. Le poste demandé suit le précédent.</p>'],
    [kept!, '<p>Lecture en cours. Reste à comparer avec les autres candidats du même poste.</p>'],
  ] as const) {
    const path = { propositionId: proposition.id, sessionId: session.id };
    await steps.syntheses.createSynthese({ path, throwOnError: true });
    await steps.syntheses.writeSynthese({ body: { content }, path, throwOnError: true });
  }

  const path = { propositionId: shared!.id, sessionId: session.id };
  await steps.syntheses.attachSyntheseFiles({
    body: { files: [pdf('Évaluation des deux dernières années')] },
    path,
    throwOnError: true,
  });
  await steps.syntheses.updateSyntheseReadersList({
    body: { readerIds: membres.slice(0, 2).map(({ id }) => id) },
    path,
    throwOnError: true,
  });
}

/** the first rapports of each membre go through every state, the others stay new */
export async function writeRapports(session: Session, membres: readonly Account[]): Promise<void> {
  for (const { id: userId, steps } of membres) {
    const { data } = await steps.membres.listMembreSessionRapports({
      path: { sessionId: session.id, userId },
      throwOnError: true,
    });

    for (const [index, status] of (['EN_COURS', 'PRET_A_SOUTENIR', 'SOUTENU'] as const).entries()) {
      const rapportId = data.items[index]?.rapport.id;
      if (!rapportId) break;

      await steps.rapports.updateRapport({
        body: { comment: '<p>Le parcours correspond au poste. Rien ne ressort du dossier.</p>', status },
        path: { rapportId },
        throwOnError: true,
      });
      if (status === 'PRET_A_SOUTENIR') {
        await steps.rapports.attachFiles({
          body: { files: [pdf('Notes de lecture du rapporteur')] },
          path: { rapportId },
          query: { usage: 'ATTACHMENT' },
          throwOnError: true,
        });
      }
    }
  }
}

/** a membre keeps a memo on a dossier they do not report on */
export async function writeMemo(session: Session, { id: userId, steps }: Account): Promise<void> {
  const { data } = await steps.sessions.listPropositions({
    path: { sessionId: session.id },
    query: { limit: 200 },
    throwOnError: true,
  });
  const proposition = data.items.find(({ rapporteurs }) => rapporteurs.every(({ id }) => id !== userId))!;

  await steps.membres.writePropositionMembreMemo({
    body: { memo: 'À relire avant la séance. Demander au rapporteur ce que devient le poste actuel.' },
    path: { propositionId: proposition.id, sessionId: session.id, userId },
    throwOnError: true,
  });
}

export async function importLodamSession(steps: TestSteps): Promise<void> {
  const content = await readFile(new URL('../../assets/lodam/lodam_transparence.xlsx', import.meta.url));

  await steps.sessions.createSessionFromLodam({
    body: {
      file: new File([content], 'Transparence Lodam.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      form: attachmentForm({
        date: isoDayFromToday(-10),
        dueDate: isoDayFromToday(45),
        formation: 'PARQUET' as const,
        name: 'Transparence importée de Lodam',
        observationClosingDate: isoDayFromToday(10),
        posteStartDate: isoDayFromToday(90),
      }),
    },
    throwOnError: true,
  });
}
