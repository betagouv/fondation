import { test } from '../fixtures.ts';
import { callsForApplications } from '../generated/api/sdk.ts';
import { jurisdictions } from '../utils/seed.ts';

const publicTest = test.extend('listPublished', async ({ apiClients }) => {
  const site = await apiClients.authenticated({ scopes: ['calls-for-applications:read'] });
  return () => callsForApplications.listPublishedCallsForApplications({ client: site.http, throwOnError: true });
});

publicTest.describe('public calls for applications routes', () => {
  publicTest(
    'should list a published specific call with the head of each court it targets, without its comment',
    async ({ expect, listPublished, publishedCall }) => {
      const id = await publishedCall({
        comment: 'Interne au CSM',
        deadline: '2100-01-15',
        guidelinesAdaptations: ['TJ  GRASSE'],
        publishedOn: '2020-01-06',
        targetCourts: ['TJ  GRASSE', 'CA  LYON'],
        type: 'SPECIFIC',
      });

      const { data, response } = await listPublished();

      expect({
        cache: response.headers.get('cache-control'),
        call: data.items.find((call) => call.id === id),
      }).toEqual({
        cache: 'private, max-age=300',
        call: {
          deadline: '2100-01-15',
          documents: [],
          id,
          period: { id: 'ONGOING', label: 'En cours' },
          publishedOn: '2020-01-06',
          target: {
            courts: [
              {
                ...jurisdictions['CA  LYON'],
                adaptsGuidelines: false,
                function: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
              },
              {
                adaptsGuidelines: true,
                function: { id: 'PRESIDENT', label: 'Président' },
                id: 'TJ  GRASSE',
                label: 'Tribunal judiciaire de Grasse',
              },
            ],
            // as Fondation shows it: the courts in the protocol order
            label: "Cour d'appel de Lyon et Tribunal judiciaire de Grasse",
            positions: [],
          },
          type: { id: 'SPECIFIC', label: 'Spécifique' },
          updatedAt: expect.any(String),
        },
      });
    },
  );

  publicTest(
    'should list a past general call with the head of every court of appeal and judicial court',
    async ({ expect, listPublished, publishedCall }) => {
      const id = await publishedCall({ deadline: '2020-01-31', publishedOn: '2020-01-06', type: 'GENERAL' });

      const { data } = await listPublished();

      const call = data.items.find((item) => item.id === id);
      expect(call?.period).toEqual({ id: 'PAST', label: 'Passé' });
      expect(call?.target.courts).toContainEqual({
        adaptsGuidelines: false,
        function: { id: 'PRESIDENT', label: 'Président' },
        id: 'TJ  GRASSE',
        label: 'Tribunal judiciaire de Grasse',
      });
      expect(call?.target.courts).not.toContainEqual(expect.objectContaining({ id: 'CC  PARIS' }));
    },
  );

  publicTest(
    'should list a call of the Cour de cassation with the positions it targets and their adaptation',
    async ({ expect, listPublished, publishedCall }) => {
      const id = await publishedCall({
        deadline: '2100-01-15',
        guidelinesAdaptedPositions: ['COUNSELLOR'],
        publishedOn: '2020-01-06',
        targetPositions: ['COUNSELLOR', 'FIRST_PRESIDENT'],
        type: 'CCASS',
      });

      const { data } = await listPublished();

      expect(data.items.find((item) => item.id === id)?.target).toEqual({
        courts: [],
        label: 'Premier président et Conseiller',
        positions: [
          { adaptsGuidelines: false, id: 'FIRST_PRESIDENT', label: 'Premier président' },
          { adaptsGuidelines: true, id: 'COUNSELLOR', label: 'Conseiller' },
        ],
      });
    },
  );

  publicTest(
    'should leave out a call not published yet, or published ahead of its day',
    async ({ createCall, expect, listPublished, publishedCall }) => {
      const unpublished = await createCall({ publishedOn: '2020-01-06', type: 'GENERAL' });
      const ahead = await publishedCall({ publishedOn: '2099-01-06', type: 'GENERAL' });

      const { data } = await listPublished();

      expect(data.items.map(({ id }) => id)).not.toEqual(expect.arrayContaining([unpublished]));
      expect(data.items.map(({ id }) => id)).not.toEqual(expect.arrayContaining([ahead]));
    },
  );
});
