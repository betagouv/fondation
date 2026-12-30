import type { LolfiArchiveContent } from 'lolfi';

import { test } from '../fixtures.ts';
import type { TestStepsAgent } from '../steps.ts';
import * as seed from '../utils/seed.ts';

function candidate(firstName: string, lastName: string): LolfiArchiveContent['sessions'][number]['candidates'][number] {
  return {
    firstName,
    lastName,
    poste: {
      grade: 'G3',
      juridiction: seed.juridictions['CA  LYON'],
      fonction: seed.fonctions.PR,
    },
    targetPoste: {
      grade: 'G3',
      juridiction: seed.juridictions['CA  GRENOBLE'],
      fonction: seed.fonctions.PR,
    },
  };
}

test.describe('Session Issues E2E', () => {
  let sessionId: string;
  let propositionIds: string[];

  test.beforeEach(async ({ sessions }) => {
    const session = await sessions.createOne({
      name: 'Transparence issues',
      createdAt: '22/04/2026',
      candidates: [candidate('ETIENNE', 'TREVOUX'), candidate('CAMILLE', 'BERNARD'), candidate('SOPHIE', 'MARTIN')],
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
      path: { sessionId },
      body: {
        issue: 'AVIS_CONFORME_OU_FAVORABLE',
        items: [
          { comment: null, propositionId: propositionIds[0]! },
          { comment: null, propositionId: propositionIds[1]! },
        ],
      },
    });
    expect(response.response?.status).toBe(204);

    const issues = await issuesByPropositionId(agent);
    expect(issues.get(propositionIds[0]!)?.value).toBe('AVIS_CONFORME_OU_FAVORABLE');
    expect(issues.get(propositionIds[1]!)?.value).toBe('AVIS_CONFORME_OU_FAVORABLE');
    expect(issues.get(propositionIds[2]!)).toBeNull();
  });

  test('keeps one comment per proposition for the same issue', async ({ agent, expect }) => {
    await agent.sessions.defineIssuePropositions({
      path: { sessionId },
      body: {
        issue: 'SURSIS_A_STATUER',
        items: [
          { comment: 'Sursis pour TREVOUX', propositionId: propositionIds[0]! },
          { comment: 'Sursis pour BERNARD', propositionId: propositionIds[1]! },
        ],
      },
      throwOnError: true,
    });

    const issues = await issuesByPropositionId(agent);
    expect(issues.get(propositionIds[0]!)).toEqual({ value: 'SURSIS_A_STATUER', comment: 'Sursis pour TREVOUX' });
    expect(issues.get(propositionIds[1]!)).toEqual({ value: 'SURSIS_A_STATUER', comment: 'Sursis pour BERNARD' });
  });

  test('clears the issue of every listed proposition', async ({ agent, expect }) => {
    const items = propositionIds.map((propositionId) => ({ comment: null, propositionId }));

    await agent.sessions.defineIssuePropositions({
      path: { sessionId },
      body: { issue: 'AVIS_CONFORME_OU_FAVORABLE', items },
      throwOnError: true,
    });

    await agent.sessions.defineIssuePropositions({
      path: { sessionId },
      body: { issue: null, items },
      throwOnError: true,
    });

    const issues = await issuesByPropositionId(agent);
    for (const propositionId of propositionIds) expect(issues.get(propositionId)).toBeNull();
  });

  test('refuses a batch without any proposition', async ({ agent, expect }) => {
    const response = await agent.sessions.defineIssuePropositions({
      path: { sessionId },
      body: { issue: 'AVIS_CONFORME_OU_FAVORABLE', items: [] },
    });

    expect(response.response?.status).toBe(400);
  });

  test('refuses an issue that requires a comment when one proposition has none', async ({ agent, expect }) => {
    const response = await agent.sessions.defineIssuePropositions({
      path: { sessionId },
      body: {
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
        items: [
          { comment: 'Motif du premier', propositionId: propositionIds[0]! },
          { comment: null, propositionId: propositionIds[1]! },
        ],
      },
    });

    expect(response.response?.status).toBe(400);

    const issues = await issuesByPropositionId(agent);
    for (const propositionId of propositionIds) expect(issues.get(propositionId)).toBeNull();
  });
});
