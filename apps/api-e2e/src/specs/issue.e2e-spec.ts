import type { LolfiArchiveContent } from 'lolfi';

import { test } from '../fixtures.ts';
import type { TestStepsAgent } from '../steps.ts';
import * as seed from '../utils/seed.ts';

function candidate(firstName: string, lastName: string): LolfiArchiveContent['sessions'][number]['candidates'][number] {
  return {
    firstName,
    lastName,
    poste: {
      fonction: seed.fonctions.PR,
      grade: 'G3',
      juridiction: seed.juridictions['CA  LYON'],
    },
    targetPoste: {
      fonction: seed.fonctions.PR,
      grade: 'G3',
      juridiction: seed.juridictions['CA  GRENOBLE'],
    },
  };
}

test.describe('Session Issues E2E', () => {
  let sessionId: string;
  let propositionIds: string[];

  test.beforeEach(async ({ sessions }) => {
    const session = await sessions.createOne({
      candidates: [candidate('ETIENNE', 'TREVOUX'), candidate('CAMILLE', 'BERNARD'), candidate('SOPHIE', 'MARTIN')],
      createdAt: '22/04/2026',
      name: 'Transparence issues',
    });
    sessionId = session.id;
    propositionIds = session.propositions.map(({ id }) => id);
  });

  function issuesByPropositionId(agent: TestStepsAgent) {
    return agent.sessions
      .listPropositions({ path: { sessionId } })
      .then(({ data }) => new Map(data!.items.map((proposition) => [proposition.id, proposition.content.issue])));
  }

  test('applies one issue to several propositions at once', async ({ agent, expect }) => {
    const response = await agent.sessions.defineIssuePropositions({
      body: {
        issue: 'AVIS_CONFORME_OU_FAVORABLE',
        items: [
          { comment: null, propositionId: propositionIds[0]! },
          { comment: null, propositionId: propositionIds[1]! },
        ],
      },
      path: { sessionId },
    });
    expect(response.response?.status).toBe(204);

    const issues = await issuesByPropositionId(agent);
    expect(issues.get(propositionIds[0]!)?.value).toBe('AVIS_CONFORME_OU_FAVORABLE');
    expect(issues.get(propositionIds[1]!)?.value).toBe('AVIS_CONFORME_OU_FAVORABLE');
    expect(issues.get(propositionIds[2]!)).toBeNull();
  });

  test('keeps one comment per proposition for the same issue', async ({ agent, expect }) => {
    await agent.sessions.defineIssuePropositions({
      body: {
        issue: 'SURSIS_A_STATUER',
        items: [
          { comment: 'Sursis pour TREVOUX', propositionId: propositionIds[0]! },
          { comment: 'Sursis pour BERNARD', propositionId: propositionIds[1]! },
        ],
      },
      path: { sessionId },
      throwOnError: true,
    });

    const issues = await issuesByPropositionId(agent);
    expect(issues.get(propositionIds[0]!)).toEqual({ comment: 'Sursis pour TREVOUX', value: 'SURSIS_A_STATUER' });
    expect(issues.get(propositionIds[1]!)).toEqual({ comment: 'Sursis pour BERNARD', value: 'SURSIS_A_STATUER' });
  });

  test('clears the issue of every listed proposition', async ({ agent, expect }) => {
    const items = propositionIds.map((propositionId) => ({ comment: null, propositionId }));

    await agent.sessions.defineIssuePropositions({
      body: { issue: 'AVIS_CONFORME_OU_FAVORABLE', items },
      path: { sessionId },
      throwOnError: true,
    });

    await agent.sessions.defineIssuePropositions({
      body: { issue: null, items },
      path: { sessionId },
      throwOnError: true,
    });

    const issues = await issuesByPropositionId(agent);
    for (const propositionId of propositionIds) expect(issues.get(propositionId)).toBeNull();
  });

  test('refuses a batch without any proposition', async ({ agent, expect }) => {
    const response = await agent.sessions.defineIssuePropositions({
      body: { issue: 'AVIS_CONFORME_OU_FAVORABLE', items: [] },
      path: { sessionId },
    });

    expect(response.response?.status).toBe(400);
  });

  test('refuses an issue that requires a comment when one proposition has none', async ({ agent, expect }) => {
    const response = await agent.sessions.defineIssuePropositions({
      body: {
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
        items: [
          { comment: 'Motif du premier', propositionId: propositionIds[0]! },
          { comment: null, propositionId: propositionIds[1]! },
        ],
      },
      path: { sessionId },
    });

    expect(response.response?.status).toBe(400);

    const issues = await issuesByPropositionId(agent);
    for (const propositionId of propositionIds) expect(issues.get(propositionId)).toBeNull();
  });
});
