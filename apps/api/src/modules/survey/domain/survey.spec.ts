import { Survey, SurveyAnswered, type SurveyAnswers, type Respondent } from './survey';

const MEMBRE: Respondent = {
  id: 'user-1',
  isAdmin: false,
  isImpersonated: false,
  role: 'MEMBRE_DU_SIEGE',
};
const SECRETARIAT: Respondent = {
  id: 'user-2',
  isAdmin: false,
  isImpersonated: false,
  role: 'SECRETARIAT_GENERAL',
};

const ADMIN: Respondent = { ...SECRETARIAT, isAdmin: true };
const PRODUCTION = { isTest: false };
const TEST = { isTest: true };

const COMMON_ANSWERS = {
  comment: null,
  easeRating: 4,
  satisfactionRating: 8,
};
const MEMBRE_ANSWERS: SurveyAnswers = {
  ...COMMON_ANSWERS,
  membre: {
    debateContribution: 'FROM_1_TO_5',
    manualWorkShare: 'FROM_10_TO_25',
    reviewThoroughness: 'YES',
  },
  secretariat: null,
};
const SECRETARIAT_ANSWERS: SurveyAnswers = {
  ...COMMON_ANSWERS,
  membre: null,
  secretariat: {
    manualWorkShare: 'LESS_THAN_10',
    otherToolPurpose: null,
    otherToolUsage: 'NONE',
  },
};

describe('Survey', () => {
  it.each([
    { questionnaire: 'SECRETARIAT', role: 'SECRETARIAT_GENERAL' },
    { questionnaire: 'MEMBRE', role: 'MEMBRE_COMMUN' },
    { questionnaire: 'MEMBRE', role: 'MEMBRE_DU_PARQUET' },
    { questionnaire: 'MEMBRE', role: 'MEMBRE_DU_SIEGE' },
  ] as const)('gives the $role the questionnaire $questionnaire', ({ questionnaire, role }) => {
    expect(Survey.questionnaireOf(role)).toBe(questionnaire);
  });

  it('records the answers of a membre', () => {
    const membreSurvey = new Survey();

    membreSurvey.answer({ answers: MEMBRE_ANSWERS, environment: PRODUCTION, respondent: MEMBRE });

    expect(membreSurvey.messages).toEqual([new SurveyAnswered('user-1', MEMBRE_ANSWERS)]);
  });

  it('records the answers of the secretariat', () => {
    const secretariatSurvey = new Survey();

    secretariatSurvey.answer({
      answers: SECRETARIAT_ANSWERS,
      environment: PRODUCTION,
      respondent: SECRETARIAT,
    });

    expect(secretariatSurvey.messages).toEqual([new SurveyAnswered('user-2', SECRETARIAT_ANSWERS)]);
  });

  it.each([
    { answers: SECRETARIAT_ANSWERS, case: 'the questionnaire of another role' },
    {
      answers: {
        ...MEMBRE_ANSWERS,
        secretariat: SECRETARIAT_ANSWERS.secretariat,
      },
      case: 'both questionnaires',
    },
    {
      answers: { ...MEMBRE_ANSWERS, membre: null },
      case: 'only the common questions',
    },
  ])('refuses $case', ({ answers }) => {
    expect(() => new Survey().answer({ answers, environment: PRODUCTION, respondent: MEMBRE })).toThrow(
      expect.objectContaining({ reason: 'WRONG_QUESTIONNAIRE' }),
    );
  });

  it.each([
    {
      access: { mode: 'ANSWER', questionnaire: 'MEMBRE' },
      case: 'a membre of the parquet',
      respondent: { ...MEMBRE, role: 'MEMBRE_DU_PARQUET' },
    },
    {
      access: { mode: 'PREVIEW', questionnaire: 'MEMBRE' },
      case: 'an admin impersonating a membre',
      respondent: { ...MEMBRE, isImpersonated: true },
    },
    {
      access: { mode: 'PREVIEW', questionnaire: 'SECRETARIAT' },
      case: 'an admin in production',
      respondent: ADMIN,
    },
  ] as const)('lets $case answer or only go through the questionnaire', ({ access, respondent }) => {
    expect(Survey.accessOf(respondent, PRODUCTION)).toEqual(access);
  });

  it('lets an admin outside production answer, to test the answers and their export', () => {
    expect(Survey.accessOf(ADMIN, TEST)).toEqual({ mode: 'TEST', questionnaire: 'SECRETARIAT' });
  });

  it.each([
    { answers: MEMBRE_ANSWERS, case: 'the questionnaire of the membres' },
    { answers: SECRETARIAT_ANSWERS, case: 'the questionnaire of the secretariat' },
  ])('records an admin outside production answering $case', ({ answers }) => {
    const adminSurvey = new Survey();

    adminSurvey.answer({ answers, environment: TEST, respondent: ADMIN });

    expect(adminSurvey.messages).toEqual([new SurveyAnswered('user-2', answers)]);
  });

  it('refuses an admin outside production answering both questionnaires', () => {
    const answers = { ...MEMBRE_ANSWERS, secretariat: SECRETARIAT_ANSWERS.secretariat };

    expect(() => new Survey().answer({ answers, environment: TEST, respondent: ADMIN })).toThrow(
      expect.objectContaining({ reason: 'WRONG_QUESTIONNAIRE' }),
    );
  });

  it.each([
    {
      case: 'the answer of an admin in production',
      reason: 'NOT_CONCERNED',
      respondent: ADMIN,
    },
    {
      case: 'an impersonated user',
      reason: 'IMPERSONATED',
      respondent: { ...SECRETARIAT, isImpersonated: true },
    },
  ] as const)('refuses $case', ({ reason, respondent }) => {
    expect(() =>
      new Survey().answer({ answers: SECRETARIAT_ANSWERS, environment: PRODUCTION, respondent }),
    ).toThrow(expect.objectContaining({ reason }));
  });
});
