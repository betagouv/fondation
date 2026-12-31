import type { DeclareVacancePosteDto } from '../generated/api/types.ts';
import type { TestSteps } from '../steps.ts';
import { attachmentForm } from '../utils/proposition-attachment.ts';
import { isoDayFromToday } from './dates.ts';
import { pdf } from './files.ts';

const VACANCES: (Pick<DeclareVacancePosteDto['form'], 'reason' | 'reasonDetail'> & { startsInDays: number })[] = [
  { reason: 'DECHARGE', startsInDays: -30 },
  { reason: 'DECES', startsInDays: -15 },
  { reason: 'MUTATION', startsInDays: 20 },
  { reason: 'NOMINATION_TRANSPARENCE_GDS', startsInDays: 45 },
  { reason: 'RADIATION', startsInDays: -60 },
  { reason: 'RETRAITE', startsInDays: 90 },
  { reason: 'REVOCATION_DISCIPLINAIRE', startsInDays: -90 },
  { reason: 'AUTRE', reasonDetail: 'Mise à disposition auprès du ministère', startsInDays: 30 },
];

/** a vacance of each reason spread over the three tables, begun or to come */
export async function writeVeilleDesPostes(steps: TestSteps): Promise<void> {
  const query = { limit: 5, statuses: ['OCCUPIED' as const] };
  const { data: courDeCassation } = await steps.veilleDesPostes.listMagistratsCourDeCassation({
    query,
    throwOnError: true,
  });
  const { data: coursDAppel } = await steps.veilleDesPostes.listPremiersPresidentsCourDAppel({
    query,
    throwOnError: true,
  });
  const { data: tribunaux } = await steps.veilleDesPostes.listPresidentsTribunalJudiciaire({
    query,
    throwOnError: true,
  });

  const vacated = [
    ...courDeCassation.items.slice(0, 4),
    ...coursDAppel.items.slice(0, 2),
    ...tribunaux.items.slice(0, 2),
  ];
  for (const [index, { magistrat }] of vacated.entries()) {
    const { startsInDays, ...vacance } = VACANCES[index]!;
    await steps.veilleDesPostes.declareVacancePoste({
      body: {
        files: vacance.reason === 'RETRAITE' ? [pdf('Arrêté de mise à la retraite')] : [],
        form: attachmentForm({ ...vacance, startDate: isoDayFromToday(startsInDays) }),
      },
      path: { magistratId: magistrat!.id },
      throwOnError: true,
    });
  }

  await steps.veilleDesPostes.writePosteComment({
    body: { comment: "Souhaite rester jusqu'à la fin de l'année judiciaire." },
    path: { magistratId: courDeCassation.items[4]!.magistrat.id },
    throwOnError: true,
  });
  for (const { juridiction } of [coursDAppel.items[2]!, tribunaux.items[2]!]) {
    await steps.veilleDesPostes.writeJuridictionComment({
      body: { comment: 'Juridiction en tension. Un remplacement rapide est attendu.' },
      path: { juridictionId: juridiction.id },
      throwOnError: true,
    });
  }
}

/** the last magistrat LOLFI installed at the head of a tribunal, whom a candidature can precede */
export async function findNominatedMagistrat(steps: TestSteps): Promise<{ id: string; nominatedOn: Date } | undefined> {
  const { data } = await steps.veilleDesPostes.listPresidentsTribunalJudiciaire({
    query: { limit: 1, sortBy: 'installationDate', sortDesc: true, statuses: ['OCCUPIED'] },
    throwOnError: true,
  });
  const id = data.items[0]?.magistrat?.id;
  if (!id) return undefined;

  const { data: magistrat } = await steps.magistrats.detailMagistrat({
    path: { magistratId: id },
    throwOnError: true,
  });
  const nomination = magistrat.nominationDate;
  return nomination
    ? { id, nominatedOn: new Date(Date.UTC(nomination.year, nomination.month - 1, nomination.day)) }
    : undefined;
}
