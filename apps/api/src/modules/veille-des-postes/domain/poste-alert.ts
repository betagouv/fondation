import { addMonths } from 'date-fns';

import { DateOnly } from '../../../utils/date-only';
import { frenchDate } from '../../../utils/french-date';
import type { Civility } from '../../magistrat/domain/magistrat-name';
import type { CourDeCassationFonction } from '../../shared/cour-de-cassation-fonction.enum';
import type { IssuePropositionEnum } from '../../shared/issue-proposition.enum';

export const POSTE_ALERTS = ['RETIREMENT', 'SEVEN_YEARS_ON_POSTE', 'PROPOSED_IN_SESSION'] as const;
export type PosteAlert = (typeof POSTE_ALERTS)[number];

export const ALERT_DEADLINES = ['WITHIN_SIX_MONTHS', 'WITHIN_TWELVE_MONTHS'] as const;
export type AlertDeadline = (typeof ALERT_DEADLINES)[number];

const ALERT_LABELS: Record<PosteAlert, string> = {
  PROPOSED_IN_SESSION: 'Magistrat proposé sur une session en cours',
  RETIREMENT: 'Départ en retraite prévisionnel',
  SEVEN_YEARS_ON_POSTE: 'Mouvement obligatoire après 7 ans',
};
const DEADLINE_LABELS: Record<AlertDeadline, string> = {
  WITHIN_SIX_MONTHS: '6 prochains mois',
  WITHIN_TWELVE_MONTHS: '12 prochains mois',
};

/** art. 76 of the ordonnance n° 58-1270: 68 for the premier président of the Cour de cassation only */
const RETIREMENT_AGE = 67;
const COUR_DE_CASSATION_PREMIER_PRESIDENT_RETIREMENT_AGE = 68;
const RETIREMENT_NOTICE_MONTHS = 12;
const YEARS_BEFORE_A_MOVE = 7;
const MOVE_NOTICE_MONTHS = 6;

export type WatchedPoste =
  | 'PREMIER_PRESIDENT_COUR_D_APPEL'
  | 'PRESIDENT_TRIBUNAL_JUDICIAIRE'
  | CourDeCassationFonction;
export type AlertRules = { movesAfterSevenYears: boolean; retirementAge: number };

/** the head of a cour d'appel or of a tribunal judiciaire, one per juridiction */
export function isHeadOfJuridiction(poste: WatchedPoste): boolean {
  return poste === 'PREMIER_PRESIDENT_COUR_D_APPEL' || poste === 'PRESIDENT_TRIBUNAL_JUDICIAIRE';
}

/** only the heads of a juridiction must move after seven years */
export function alertRulesOf(poste: WatchedPoste): AlertRules {
  if (isHeadOfJuridiction(poste)) {
    return { movesAfterSevenYears: true, retirementAge: RETIREMENT_AGE };
  }
  return {
    movesAfterSevenYears: false,
    retirementAge:
      poste === 'PREMIER_PRESIDENT' ? COUR_DE_CASSATION_PREMIER_PRESIDENT_RETIREMENT_AGE : RETIREMENT_AGE,
  };
}

export type PropositionStage = 'NOMINATED' | 'PROPOSED';
const PROPOSITION_VERBS: Record<PropositionStage, { man: string; woman: string }> = {
  NOMINATED: { man: 'Nommé', woman: 'Nommée' },
  PROPOSED: { man: 'Proposé', woman: 'Proposée' },
};
export type MagistratProposition = {
  sessionDate: DateOnly;
  sessionName: string;
  stage: PropositionStage;
  targetedPoste: string | null;
};

/**
 * proposed until a validated procès-verbal gives it a final issue, whatever the date of its session. A
 * favorable one names the magistrat, who is leaving, until LOLFI puts them on the poste it targets. Null once
 * nothing is awaited
 */
export function propositionStageOf(proposition: {
  isArchived: boolean;
  isOnTargetedPoste: boolean;
  isRestitue: boolean;
  issue: IssuePropositionEnum | null;
}): PropositionStage | null {
  if (proposition.isArchived) return null;
  if (!proposition.isRestitue) return 'PROPOSED';
  return proposition.issue === 'AVIS_CONFORME_OU_FAVORABLE' && !proposition.isOnTargetedPoste
    ? 'NOMINATED'
    : null;
}

export type MagistratFacts = {
  birthDate: DateOnly | null;
  civility: Civility | null;
  installationDate: DateOnly | null;
  proposition: MagistratProposition | null;
};

/** the label is the sentence of the specification, the short label fits in a table cell */
export type MagistratAlert = {
  /** null beyond twelve months, which only a proposition for a far session can reach */
  deadline: AlertDeadline | null;
  dueDate: DateOnly;
  id: PosteAlert;
  label: string;
  shortLabel: string;
};

/** the most urgent first: the sort by alert reads the first one */
export function alertsOf(magistrat: MagistratFacts, rules: AlertRules, today: DateOnly): MagistratAlert[] {
  const alerts: Omit<MagistratAlert, 'deadline'>[] = [];

  if (magistrat.birthDate) {
    const dueDate = plusMonths(magistrat.birthDate, rules.retirementAge * 12);
    if (!plusMonths(dueDate, -RETIREMENT_NOTICE_MONTHS).isAfter(today)) {
      alerts.push({
        dueDate,
        id: 'RETIREMENT',
        ...(dueDate.isAfter(today)
          ? {
              label: `Départ en retraite prévisionnel à ${rules.retirementAge} ans à partir du ${frenchDate(dueDate)}`,
              shortLabel: `Retraite le ${frenchDate(dueDate)}`,
            }
          : {
              label: `Âge limite de départ en retraite de ${rules.retirementAge} ans atteint le ${frenchDate(dueDate)}`,
              shortLabel: `Âge limite atteint le ${frenchDate(dueDate)}`,
            }),
      });
    }
  }
  if (rules.movesAfterSevenYears && magistrat.installationDate) {
    const dueDate = plusMonths(magistrat.installationDate, YEARS_BEFORE_A_MOVE * 12);
    if (!plusMonths(dueDate, -MOVE_NOTICE_MONTHS).isAfter(today)) {
      alerts.push({
        dueDate,
        id: 'SEVEN_YEARS_ON_POSTE',
        ...(dueDate.isAfter(today)
          ? {
              label: `En poste depuis plus de 7 ans à partir du ${frenchDate(dueDate)}`,
              shortLabel: `7 ans en poste le ${frenchDate(dueDate)}`,
            }
          : {
              label: `7 ans en poste atteints le ${frenchDate(dueDate)}`,
              shortLabel: `7 ans en poste atteints le ${frenchDate(dueDate)}`,
            }),
      });
    }
  }
  if (magistrat.proposition) {
    const { sessionDate, sessionName, stage, targetedPoste } = magistrat.proposition;
    const session = `la session "${sessionName}" du ${frenchDate(sessionDate)}`;
    const verb = magistrat.civility === 'MME' ? PROPOSITION_VERBS[stage].woman : PROPOSITION_VERBS[stage].man;
    alerts.push({
      dueDate: sessionDate,
      id: 'PROPOSED_IN_SESSION',
      label: targetedPoste
        ? `${verb} sur le poste "${targetedPoste}" de ${session}`
        : `${verb} sur un poste de ${session}`,
      shortLabel: `${verb} en session du ${frenchDate(sessionDate)}`,
    });
  }

  return alerts
    .map((alert) => ({ ...alert, deadline: deadlineOf(alert.dueDate, today) }))
    .toSorted((a, b) => a.dueDate.toDate().getTime() - b.dueDate.toDate().getTime());
}

/** the deadlines a magistrat answers: an alert within six months is within twelve months too */
export function deadlinesOf(alerts: readonly { deadline: AlertDeadline | null }[]): AlertDeadline[] {
  if (alerts.some(({ deadline }) => deadline === 'WITHIN_SIX_MONTHS')) return [...ALERT_DEADLINES];
  return alerts.some(({ deadline }) => deadline === 'WITHIN_TWELVE_MONTHS') ? ['WITHIN_TWELVE_MONTHS'] : [];
}

export function deadlineOf(dueDate: DateOnly, today: DateOnly): AlertDeadline | null {
  if (!dueDate.isAfter(plusMonths(today, 6))) return 'WITHIN_SIX_MONTHS';
  return dueDate.isAfter(plusMonths(today, 12)) ? null : 'WITHIN_TWELVE_MONTHS';
}

export function posteAlerts(): { id: PosteAlert; label: string }[] {
  return POSTE_ALERTS.map((id) => ({ id, label: ALERT_LABELS[id] }));
}

export function alertDeadlines(): { id: AlertDeadline; label: string }[] {
  return ALERT_DEADLINES.map((id) => ({ id, label: DEADLINE_LABELS[id] }));
}

function plusMonths(date: DateOnly, months: number): DateOnly {
  const moved = addMonths(date.toLocalStartOfDay(), months);
  return new DateOnly(moved.getFullYear(), moved.getMonth() + 1, moved.getDate());
}
