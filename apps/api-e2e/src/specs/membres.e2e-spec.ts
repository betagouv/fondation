import { randomUUID } from 'node:crypto';

import { test } from '../fixtures.ts';
import * as seed from '../utils/seed.ts';

test.describe('Membres E2E', () => {
  test.describe('Given a user with role SECRETARIAT_GENERAL', () => {
    let membreId: string;
    let membreLastName: string;
    let juridictionIds: string[];
    let magistratId: string;

    // Juridictions are populated by importing a LODAM session
    test.beforeEach(async ({ agent, sessions, registerUser, expect }) => {
      const session = await sessions.createOne({
        name: `Setup (${randomUUID()})`,
        createdAt: '22/04/2026',
        candidates: [
          {
            firstName: 'ETIENNE',
            lastName: 'TREVOUX',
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
          },
        ],
      });
      magistratId = session.propositions[0]!.magistratId;

      const juridictions = await agent.juridictions.search({ query: { search: 'LYON' } });
      expect(juridictions.response?.status).toBe(200);
      juridictionIds = juridictions.data!.items.map((j) => j.id).slice(0, 1);

      const membre = await registerUser('MEMBRE_COMMUN');
      membreId = membre.id;
      membreLastName = membre.lastName;
    });

    test('updates a membre excluded juridictions', async ({ agent, expect }) => {
      const detailedMembreBefore = await agent.membres.detailsMembre({
        path: { userId: membreId },
      });
      expect(detailedMembreBefore.data?.excludedJuridictions).toEqual([]);

      const updateRes = await agent.membres.excludeJuridictions({
        path: { userId: membreId },
        body: { juridictionIds },
      });
      expect(updateRes.response?.status).toBe(204);

      const detailedMembreAfter = await agent.membres.detailsMembre({ path: { userId: membreId } });
      expect(detailedMembreAfter.data?.excludedJuridictions).toEqual([
        expect.objectContaining({ id: expect.stringMatching(/LYON/i) }),
      ]);
    });

    test('replaces the magistrats a membre excludes', async ({ agent, expect }) => {
      const updated = await agent.membres.excludeMagistrats({
        body: { magistratIds: [magistratId] },
        path: { userId: membreId },
      });
      expect(updated.response?.status).toBe(204);

      const { data } = await agent.membres.detailsMembre({ path: { userId: membreId }, throwOnError: true });
      expect(data.excludedMagistrats).toEqual([
        {
          currentPoste: {
            fonction: expect.objectContaining({ id: seed.fonctions.PR.id }),
            juridiction: expect.objectContaining({ id: seed.juridictions['CA  LYON'].id }),
          },
          grade: 'G3',
          id: magistratId,
          name: 'TREVOUX Etienne',
          status: 'ACTIVE',
        },
      ]);

      await agent.membres.excludeMagistrats({ body: { magistratIds: [] }, path: { userId: membreId } });
      const emptied = await agent.membres.detailsMembre({ path: { userId: membreId }, throwOnError: true });
      expect(emptied.data.excludedMagistrats).toEqual([]);
    });

    test('details a membre with the count of their rapports', async ({ agent, expect, sessions }) => {
      await sessions.createOne(
        {
          candidates: [
            {
              firstName: 'ETIENNE',
              lastName: 'TREVOUX',
              poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
              targetPoste: {
                fonction: seed.fonctions.PR,
                grade: 'G3',
                juridiction: seed.juridictions['CA  GRENOBLE'],
              },
            },
          ],
          createdAt: '22/04/2026',
          name: `Rapports (${randomUUID()})`,
        },
        { rapporteurs: [{ id: membreId }] },
      );

      const { data } = await agent.membres.detailsMembre({ path: { userId: membreId }, throwOnError: true });

      expect(data.stats).toEqual([{ count: 1, targetedGrade: 'G3', year: expect.any(Number) }]);
    });

    test('lists membres with their formation and excluded juridictions', async ({ agent, expect }) => {
      await agent.membres.excludeJuridictions({ path: { userId: membreId }, body: { juridictionIds } });

      const membres = await agent.membres.listMembres({
        query: { formations: [], search: membreLastName },
      });
      expect(membres.response?.status).toBe(200);

      const membre = membres.data?.items.find(({ id }) => id === membreId);
      expect(membre?.excludedJuridictions).toEqual([expect.objectContaining({ id: expect.stringMatching(/LYON/i) })]);
      expect(membre?.formation).toEqual({ id: 'COMMUN', label: 'Commun' });
    });

    test('lists a deactivated membre to an admin', async ({ admin, expect }) => {
      await admin.administration.deactivate({ path: { userId: membreId }, throwOnError: true });

      const { data } = await admin.membres.listMembres({
        query: { formations: [], search: membreLastName, statuses: ['DEACTIVATED'] },
        throwOnError: true,
      });

      expect(data.items).toContainEqual(expect.objectContaining({ id: membreId, status: 'DEACTIVATED' }));
    });
  });

  test.describe('Given a user with role MEMBRE_COMMUN', () => {
    test('writes, reads back then erases their notes on a proposition', async ({ logIn, sessions, expect }) => {
      const session = await sessions.createOne({
        name: `Notes (${randomUUID()})`,
        createdAt: '22/04/2026',
        candidates: [
          {
            firstName: 'ETIENNE',
            lastName: 'TREVOUX',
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
          },
        ],
      });
      const membre = await logIn('MEMBRE_COMMUN');
      const proposition = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const path = { ...proposition, userId: membre['@user']!.id };

      await membre.membres.writePropositionMembreMemo({ body: { memo: 'À relire' }, path, throwOnError: true });
      const written = await membre.sessions.detailProposition({ path: proposition });
      expect(written.data!.memo).toEqual({ value: 'À relire', visibility: 'VISIBLE' });

      await membre.membres.writePropositionMembreMemo({ body: { memo: '' }, path, throwOnError: true });
      const erased = await membre.sessions.detailProposition({ path: proposition });
      expect(erased.data!.memo).toEqual({ value: null, visibility: 'VISIBLE' });
    });

    test('keeps their notes private from the admin impersonating them', async ({
      expect,
      impersonate,
      logIn,
      sessions,
    }) => {
      const session = await sessions.createOne({
        candidates: [
          {
            firstName: 'ETIENNE',
            lastName: 'TREVOUX',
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
          },
        ],
        createdAt: '22/04/2026',
        name: `Notes (${randomUUID()})`,
      });
      const membre = await logIn('MEMBRE_COMMUN');
      const proposition = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const path = { ...proposition, userId: membre['@user']!.id };
      await membre.membres.writePropositionMembreMemo({ body: { memo: 'À relire' }, path, throwOnError: true });

      const impersonator = await impersonate(membre['@user']!);

      const read = await impersonator.sessions.detailProposition({ path: proposition });
      expect(read.data!.memo).toEqual({ visibility: 'PRIVATE' });
      const refused = await impersonator.membres.writePropositionMembreMemo({ body: { memo: '' }, path });
      expect(refused.response?.status).toBe(403);
      const kept = await membre.sessions.detailProposition({ path: proposition });
      expect(kept.data!.memo).toEqual({ value: 'À relire', visibility: 'VISIBLE' });
    });
  });

  test.describe('Given a user with role MEMBRE_DU_SIEGE', () => {
    test('cannot find a proposition of a PARQUET session to write their notes on', async ({
      logIn,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne({
        name: `Notes (${randomUUID()})`,
        createdAt: '22/04/2026',
        candidates: [
          {
            firstName: 'ETIENNE',
            lastName: 'TREVOUX',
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
          },
        ],
      });
      const membre = await logIn('MEMBRE_DU_SIEGE');
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id, userId: membre['@user']!.id };

      const refused = await membre.membres.writePropositionMembreMemo({ body: { memo: 'À relire' }, path });
      expect(refused.response?.status).toBe(404);
    });
  });
});
