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

test.describe('Session Outcomes E2E', () => {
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

  function outcomesByPropositionId(agent: TestStepsAgent) {
    return agent.sessions
      .listPropositions({ path: { sessionId } })
      .then(({ data }) => new Map(data!.items.map((proposition) => [proposition.id, proposition.content.outcome])));
  }

  test('applies one outcome to several propositions at once', async ({ agent, expect }) => {
    const response = await agent.sessions.definePropositionsOutcome({
      path: { sessionId },
      body: {
        items: [
          { comment: null, propositionId: propositionIds[0]! },
          { comment: null, propositionId: propositionIds[1]! },
        ],
        outcome: 'VALIDATED',
      },
    });
    expect(response.response?.status).toBe(204);

    const outcomes = await outcomesByPropositionId(agent);
    expect(outcomes.get(propositionIds[0]!)?.value).toBe('VALIDATED');
    expect(outcomes.get(propositionIds[1]!)?.value).toBe('VALIDATED');
    expect(outcomes.get(propositionIds[2]!)).toBeNull();
  });

  test('keeps one comment per proposition for the same outcome', async ({ agent, expect }) => {
    await agent.sessions.definePropositionsOutcome({
      path: { sessionId },
      body: {
        items: [
          { comment: 'Sursis pour TREVOUX', propositionId: propositionIds[0]! },
          { comment: 'Sursis pour BERNARD', propositionId: propositionIds[1]! },
        ],
        outcome: 'SUSPENDED',
      },
      throwOnError: true,
    });

    const outcomes = await outcomesByPropositionId(agent);
    expect(outcomes.get(propositionIds[0]!)).toEqual({ value: 'SUSPENDED', comment: 'Sursis pour TREVOUX' });
    expect(outcomes.get(propositionIds[1]!)).toEqual({ value: 'SUSPENDED', comment: 'Sursis pour BERNARD' });
  });

  test('clears the outcome of every listed proposition', async ({ agent, expect }) => {
    const items = propositionIds.map((propositionId) => ({ comment: null, propositionId }));

    await agent.sessions.definePropositionsOutcome({
      path: { sessionId },
      body: { items, outcome: 'VALIDATED' },
      throwOnError: true,
    });

    await agent.sessions.definePropositionsOutcome({
      path: { sessionId },
      body: { items, outcome: null },
      throwOnError: true,
    });

    const outcomes = await outcomesByPropositionId(agent);
    for (const propositionId of propositionIds) expect(outcomes.get(propositionId)).toBeNull();
  });

  test('refuses a batch without any proposition', async ({ agent, expect }) => {
    const response = await agent.sessions.definePropositionsOutcome({
      path: { sessionId },
      body: { items: [], outcome: 'VALIDATED' },
    });

    expect(response.response?.status).toBe(400);
  });

  test('refuses an outcome that requires a comment when one proposition has none', async ({ agent, expect }) => {
    const response = await agent.sessions.definePropositionsOutcome({
      path: { sessionId },
      body: {
        items: [
          { comment: 'Motif du premier', propositionId: propositionIds[0]! },
          { comment: null, propositionId: propositionIds[1]! },
        ],
        outcome: 'NON_VALIDATED',
      },
    });

    expect(response.response?.status).toBe(400);

    const outcomes = await outcomesByPropositionId(agent);
    for (const propositionId of propositionIds) expect(outcomes.get(propositionId)).toBeNull();
  });
});
