import { Injectable, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import { type Sheet, Spreadsheet } from '../../../framework/files';
import type {
  DebateContribution,
  SurveyAnswers,
  ManualWorkShare,
  OtherToolUsage,
  ReviewThoroughness,
} from '../../domain/survey';

type MemberAnswers = SurveyAnswers & {
  member: NonNullable<SurveyAnswers['member']>;
};
type SecretariatAnswers = SurveyAnswers & {
  secretariat: NonNullable<SurveyAnswers['secretariat']>;
};
type Submission<T> = { answeredAt: Date; answers: T; respondent: number };
type Row<T> = T & { answeredOn: DateOnly; changes: string[]; respondent: number; sendNumber: number };
type Question<T> = { label: string; width: number } & (
  | { type: 'longText' | 'text'; valueOf: (answers: T) => string | null }
  | { type: 'number'; valueOf: (answers: T) => number }
);

const MANUAL_WORK_SHARE_LABELS: Record<ManualWorkShare, string> = {
  FROM_10_TO_25: '10 à 25 %',
  FROM_25_TO_40: '25 à 40 %',
  FROM_40_TO_60: '40 à 60 %',
  LESS_THAN_10: 'Moins de 10 %',
  MORE_THAN_60: 'Plus de 60 %',
};

const DEBATE_CONTRIBUTION_LABELS: Record<DebateContribution, string> = {
  FROM_1_TO_5: 'Entre 1 et 5 fois',
  MORE_THAN_5: 'Plus de 5 fois',
  NEVER: 'Jamais',
};

const REVIEW_THOROUGHNESS_LABELS: Record<ReviewThoroughness, string> = {
  NO_LACK_OF_INFORMATION: "Non, des informations m'ont manqué",
  NO_LACK_OF_TIME: "Non, le temps m'a manqué",
  PARTIALLY: 'Partiellement',
  YES: 'Oui',
};

const OTHER_TOOL_USAGE_LABELS: Record<OtherToolUsage, string> = {
  NONE: "Non, tout s'est fait dans Fondation",
  OCCASIONALLY: 'Oui, ponctuellement',
  SIGNIFICANTLY: 'Oui, pour une partie importante du travail',
};

const RATING_QUESTIONS: Question<SurveyAnswers>[] = [
  { label: 'Facilité (1 à 5)', type: 'number', valueOf: (answers) => answers.easeRating, width: 10 },
  {
    label: 'Satisfaction (1 à 10)',
    type: 'number',
    valueOf: (answers) => answers.satisfactionRating,
    width: 12,
  },
];

const COMMENT_QUESTION: Question<SurveyAnswers> = {
  label: 'Ce qui a aidé ou est à améliorer',
  type: 'longText',
  valueOf: (answers) => answers.comment,
  width: 40,
};

const MEMBER_QUESTIONS: Question<MemberAnswers>[] = [
  ...RATING_QUESTIONS,
  {
    label: 'Temps de manipulation',
    type: 'text',
    valueOf: (answers) => MANUAL_WORK_SHARE_LABELS[answers.member.manualWorkShare],
    width: 14,
  },
  {
    label: 'Contribution au débat',
    type: 'text',
    valueOf: (answers) => DEBATE_CONTRIBUTION_LABELS[answers.member.debateContribution],
    width: 17,
  },
  {
    label: 'Préparation des rapports',
    type: 'longText',
    valueOf: (answers) => REVIEW_THOROUGHNESS_LABELS[answers.member.reviewThoroughness],
    width: 24,
  },
  COMMENT_QUESTION,
];

const SECRETARIAT_QUESTIONS: Question<SecretariatAnswers>[] = [
  ...RATING_QUESTIONS,
  {
    label: 'Temps de ressaisie',
    type: 'text',
    valueOf: (answers) => MANUAL_WORK_SHARE_LABELS[answers.secretariat.manualWorkShare],
    width: 14,
  },
  {
    label: 'Autre outil que Fondation',
    type: 'longText',
    valueOf: (answers) => OTHER_TOOL_USAGE_LABELS[answers.secretariat.otherToolUsage],
    width: 22,
  },
  {
    label: 'Usage de cet autre outil',
    type: 'longText',
    valueOf: (answers) => answers.secretariat.otherToolPurpose,
    width: 28,
  },
  COMMENT_QUESTION,
];

function signed(gap: number): string {
  return gap > 0 ? `+${gap}` : String(gap);
}

// submissions grouped by respondent, then from the oldest to the newest: each one is compared to the one before
function sheetOf<T>(props: {
  name: string;
  questions: readonly Question<T>[];
  submissions: readonly Submission<T>[];
}): Sheet {
  let sendNumber = 0;
  const rows = props.submissions.map((submission, index): Row<T> => {
    const previous =
      props.submissions[index - 1]?.respondent === submission.respondent
        ? props.submissions[index - 1]
        : undefined;
    sendNumber = previous ? sendNumber + 1 : 1;

    const changes = previous
      ? props.questions.flatMap((question) => {
          const before = question.valueOf(previous.answers);
          const after = question.valueOf(submission.answers);
          if (before === after) return [];
          const gap =
            typeof after === 'number' && typeof before === 'number' ? ` (${signed(after - before)})` : '';
          return [`${question.label} : ${before || 'vide'} → ${after || 'vide'}${gap}`];
        })
      : [];

    return {
      ...submission.answers,
      answeredOn: DateOnly.fromInstantInParis(submission.answeredAt),
      changes,
      respondent: submission.respondent,
      sendNumber,
    };
  });

  return Spreadsheet.sheet<Row<T>>({
    columns: [
      { label: 'Répondant', required: true, type: 'number', valueOf: (row) => row.respondent, width: 11 },
      { label: 'Envoi n°', type: 'number', valueOf: (row) => row.sendNumber, width: 9 },
      { label: 'Rempli le', type: 'date', valueOf: (row) => row.answeredOn, width: 12 },
      ...props.questions,
      { label: 'Réponses modifiées', type: 'longText', valueOf: (row) => row.changes, width: 40 },
    ],
    count: { one: 'réponse', other: 'réponses' },
    // an empty tab would look like answers went missing, when they are in the other one
    emptyText: "Aucune réponse pour l'instant",
    name: props.name,
    rows,
    title: { context: props.name, subject: 'Avis des utilisateurs' },
  });
}

@Injectable()
export class ListSurveysAsExcelQuery {
  constructor(
    private readonly db: Db,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(): Promise<StreamableFile> {
    const surveys = await this.db.tx.survey.findMany({
      orderBy: { answeredAt: 'asc' },
      select: {
        answeredAt: true,
        comment: true,
        easeRating: true,
        member: { select: { debateContribution: true, manualWorkShare: true, reviewThoroughness: true } },
        satisfactionRating: true,
        secretariat: { select: { manualWorkShare: true, otherToolPurpose: true, otherToolUsage: true } },
        userId: true,
      } satisfies Prisma.SurveySelect,
    });

    // pseudonymous: numbered in the order of their first answer, stable as long as no user is deleted (the app never does)
    const respondents = new Map<string, number>();
    for (const { userId } of surveys)
      if (!respondents.has(userId)) respondents.set(userId, respondents.size + 1);
    const submissions = surveys
      .map(({ answeredAt, userId, ...answers }) => ({
        answeredAt,
        answers,
        respondent: respondents.get(userId)!,
      }))
      .toSorted((a, b) => a.respondent - b.respondent);

    return this.spreadsheet.toFile({
      fileName: ['avis-utilisateurs'],
      sheets: [
        sheetOf({
          name: 'Membres',
          questions: MEMBER_QUESTIONS,
          submissions: submissions.filter(
            (submission): submission is Submission<MemberAnswers> => !!submission.answers.member,
          ),
        }),
        sheetOf({
          name: 'Secrétariat général',
          questions: SECRETARIAT_QUESTIONS,
          submissions: submissions.filter(
            (submission): submission is Submission<SecretariatAnswers> => !!submission.answers.secretariat,
          ),
        }),
      ],
    });
  }
}
