import { test } from '../fixtures.ts';
import type { AnswerSurveyDto } from '../generated/api/types.ts';

const MEMBRE_ANSWERS = {
  comment: 'La recherche des dossiers',
  easeRating: 4,
  membre: { debateContribution: 'FROM_1_TO_5', manualWorkShare: 'FROM_10_TO_25', reviewThoroughness: 'YES' },
  satisfactionRating: 8,
  secretariat: null,
} satisfies AnswerSurveyDto;

test.describe('Survey E2E', () => {
  test('a membre answers the survey, then answers it again', async ({ membre, expect }) => {
    const found = await membre.surveys.findSurvey();
    expect(found.data?.survey).toEqual({ last: null, questionnaire: 'MEMBRE', status: 'NOT_ANSWERED' });

    const answered = await membre.surveys.answerSurvey({ body: MEMBRE_ANSWERS });
    expect(answered.response?.status).toBe(204);

    const answeredAgain = await membre.surveys.answerSurvey({ body: MEMBRE_ANSWERS });
    expect(answeredAgain.response?.status).toBe(204);

    const foundAgain = await membre.surveys.findSurvey();
    expect(foundAgain.data?.survey).toEqual({
      last: { answeredOn: expect.any(Object) },
      questionnaire: 'MEMBRE',
      status: 'ANSWERED',
    });
  });

  test('the secretariat answers its survey', async ({ agent, expect }) => {
    const found = await agent.surveys.findSurvey();
    expect(found.data?.survey?.questionnaire).toBe('SECRETARIAT');

    const answered = await agent.surveys.answerSurvey({
      body: {
        comment: null,
        easeRating: 3,
        membre: null,
        satisfactionRating: 6,
        secretariat: {
          manualWorkShare: 'FROM_25_TO_40',
          otherToolPurpose: 'Le tableur',
          otherToolUsage: 'OCCASIONALLY',
        },
      },
    });
    expect(answered.response?.status).toBe(204);
  });

  test('an admin answers outside production, to test the answers and their export', async ({ admin, expect }) => {
    const found = await admin.surveys.findSurvey();
    expect(found.data?.survey).toEqual({ last: null, questionnaire: 'SECRETARIAT', status: 'TEST' });

    const answered = await admin.surveys.answerSurvey({ body: MEMBRE_ANSWERS });
    expect(answered.response?.status).toBe(204);
  });
});
