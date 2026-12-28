import { targetPost, test, uniquePrecision } from '../fixtures.ts';
import { callsForApplications } from '../generated/api/sdk.ts';
import { makeFile } from '../utils/files.ts';
import { attachmentForm } from '../utils/nomination-file-attachment.ts';
import { juridictions } from '../utils/seed.ts';

const publicTest = test
  .extend('site', ({ apiClients }) => apiClients.authenticated({ scopes: ['calls-for-applications:read'] }))
  .extend(
    'listPublished',
    ({ site }) =>
      () =>
        callsForApplications.listPublishedCallsForApplications({ client: site.http, throwOnError: true }),
  )
  /** follows the url the list gives, as the site does */
  .extend(
    'download',
    ({ baseUrl, site }) =>
      (url: string) =>
        fetch(`${baseUrl}${url}`, { headers: { Authorization: `Bearer ${site.token}` } }),
  )
  /** by an administrator: only one changes a published call */
  .extend('attach', ({ admin }) => async (callId: string, type: 'OTHER' | 'TEMPLATE_ANNEX', file: File) => {
    await admin.callsForApplications.addCallForApplicationsAttachments({
      body: { files: [file], form: attachmentForm({ type }) },
      path: { callId },
      throwOnError: true,
    });
  });

const generalCall = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' } as const;

publicTest.describe('public calls for applications routes', () => {
  publicTest(
    'should list a published specific call with the head of each juridiction it targets, without its comment',
    async ({ expect, listPublished, publishedCall }) => {
      const id = await publishedCall({
        comment: 'Interne au CSM',
        deadline: '2100-01-15',
        guidelinesAdaptations: ['TJ  GRASSE'],
        publishedOn: '2020-01-06',
        targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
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
                ...juridictions['CA  LYON'],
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
            // as Fondation shows it: the juridictions in the protocol order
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
    "should list a past general call with the head of every cour d'appel and tribunal judiciaire",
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
    'should list a call of the Cour de cassation with each post it targets, its chamber, its precision and its adaptation',
    async ({ expect, listPublished, postsOf, publishedCall }) => {
      const precision = uniquePrecision('chargé de mission');
      const id = await publishedCall({
        deadline: '2100-01-15',
        publishedOn: '2020-01-06',
        targetPositions: [
          targetPost('COUNSELLOR', { adaptsGuidelines: true, precision, profiled: true }),
          targetPost('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
        ],
        type: 'CCASS',
      });
      const posts = await postsOf(id);

      const { data } = await listPublished();

      expect(data.items.find((item) => item.id === id)?.target).toEqual({
        courts: [],
        label: 'Président de la chambre sociale et Conseiller (profilé)',
        positions: [
          {
            adaptsGuidelines: false,
            chamber: { id: 'SOCIAL', label: 'Chambre sociale' },
            id: posts.get('Président de la chambre sociale')!.id,
            label: 'Président de la chambre sociale',
            position: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
            precision: null,
          },
          {
            adaptsGuidelines: true,
            chamber: null,
            id: posts.get('Conseiller (profilé)')!.id,
            label: 'Conseiller (profilé)',
            position: { id: 'COUNSELLOR', label: 'Conseiller' },
            precision,
          },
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

  publicTest(
    'should list the version signed by the president of a call published without a generated document',
    async ({ agent, createCall, expect, listPublished }) => {
      const id = await createCall(generalCall);
      const path = { callId: id };
      await agent.callsForApplications.addCallForApplicationsAttachments({
        body: {
          files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
        },
        path,
        throwOnError: true,
      });
      await agent.callsForApplications.publishCallForApplications({
        body: { deadline: generalCall.deadline, publishedOn: generalCall.publishedOn },
        path,
        throwOnError: true,
      });

      const { data } = await listPublished();

      expect(data.items.find((item) => item.id === id)?.documents).toEqual([
        expect.objectContaining({ name: 'Appel signé.pdf', type: { id: 'CALL', label: 'Appel à candidatures' } }),
      ]);
    },
  );

  publicTest(
    'should list the version of the call its signatory signed, as the file Fondation keeps',
    async ({ download, expect, listPublished, signedCall }) => {
      const { id, signed } = await signedCall(generalCall);

      const { data } = await listPublished();
      const documents = data.items.find((item) => item.id === id)?.documents ?? [];
      const response = await download(documents[0]?.url ?? '');

      expect({
        cache: response.headers.get('cache-control'),
        content: Buffer.from(await response.arrayBuffer()).equals(Buffer.from(await signed.arrayBuffer())),
        disposition: response.headers.get('content-disposition'),
        documents,
        type: response.headers.get('content-type'),
      }).toEqual({
        cache: 'private, max-age=300',
        content: true,
        disposition: `attachment; filename="Appel signé.pdf"; filename*=UTF-8''Appel%20sign%C3%A9.pdf`,
        documents: [
          {
            id: expect.any(String),
            name: 'Appel signé.pdf',
            type: { id: 'CALL', label: 'Appel à candidatures' },
            updatedAt: expect.any(String),
            url: `/api/public/v1/calls-for-applications/${id}/documents/${documents[0]?.id}`,
          },
        ],
        type: 'application/pdf',
      });
    },
  );

  publicTest(
    'should list the annex of the call after it and let download it',
    async ({ attach, download, expect, listPublished, signedCall }) => {
      const { id } = await signedCall(generalCall);
      const annex = makeFile({ name: 'Fiche de poste.pdf', type: 'application/pdf' });
      await attach(id, 'TEMPLATE_ANNEX', annex);

      const { data } = await listPublished();
      const documents = data.items.find((item) => item.id === id)?.documents ?? [];
      const response = await download(documents[1]?.url ?? '');

      expect({
        content: Buffer.from(await response.arrayBuffer()).equals(Buffer.from(await annex.arrayBuffer())),
        documents: documents.map(({ name, type }) => ({ name, type })),
        type: response.headers.get('content-type'),
      }).toEqual({
        content: true,
        documents: [
          { name: 'Appel signé.pdf', type: { id: 'CALL', label: 'Appel à candidatures' } },
          { name: 'Fiche de poste.pdf', type: { id: 'ANNEX', label: 'Annexe' } },
        ],
        type: 'application/pdf',
      });
    },
  );

  publicTest(
    'should list the annexes added together in the order Fondation lists them',
    async ({ admin, expect, listPublished, signedCall, sql }) => {
      const { id } = await signedCall(generalCall);
      await admin.callsForApplications.addCallForApplicationsAttachments({
        body: {
          files: [
            makeFile({ name: 'Annexe-1 fiche de poste.pdf', type: 'application/pdf' }),
            makeFile({ name: 'Annexe 2 calendrier.pdf', type: 'application/pdf' }),
          ],
          form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
        },
        path: { callId: id },
        throwOnError: true,
      });
      // added together, whatever the time each insert took
      await sql`
        update files_context.files set created_at = '2026-12-07T09:00:00'
        where name in ('Annexe-1 fiche de poste.pdf', 'Annexe 2 calendrier.pdf')
          and id in (select file_id from nominations_context.call_for_applications_attachment where call_id = ${id})`;
      const { data: fondation } = await admin.callsForApplications.listCallForApplicationsAttachments({
        path: { callId: id },
        throwOnError: true,
      });

      const { data } = await listPublished();

      const [, ...annexes] = data.items.find((item) => item.id === id)?.documents ?? [];
      expect(annexes.map(({ name }) => name)).toEqual(fondation.items.map(({ name }) => name));
    },
  );

  publicTest(
    'should give a replaced annex under a new id, and move the updatedAt of the call',
    async ({ admin, attach, download, expect, listPublished, signedCall }) => {
      const { id } = await signedCall(generalCall);
      await attach(id, 'TEMPLATE_ANNEX', makeFile({ name: 'Fiche de poste.pdf', type: 'application/pdf' }));
      const { data: before } = await listPublished();
      const call = before.items.find((item) => item.id === id);
      const [, replaced] = call?.documents ?? [];

      // a replacement is a removal, then an addition
      await admin.callsForApplications.removeCallForApplicationsAttachment({
        path: { callId: id, fileId: replaced?.id ?? '' },
        throwOnError: true,
      });
      await attach(id, 'TEMPLATE_ANNEX', makeFile({ name: 'Fiche de poste.pdf', type: 'application/pdf' }));

      const { data: after } = await listPublished();
      const replacedCall = after.items.find((item) => item.id === id);
      const [, replacing] = replacedCall?.documents ?? [];
      const response = await download(replaced?.url ?? '');
      expect({
        callUpdated: replacedCall?.updatedAt !== call?.updatedAt,
        newId: replacing !== undefined && replacing.id !== replaced?.id,
        replaced: response.status,
      }).toEqual({ callUpdated: true, newId: true, replaced: 404 });
    },
  );

  publicTest(
    'should not let download an attachment the call keeps for Fondation',
    async ({ admin, attach, download, expect, signedCall }) => {
      const { id } = await signedCall(generalCall);
      await attach(id, 'OTHER', makeFile({ name: 'Note interne.pdf', type: 'application/pdf' }));
      const { data: attachments } = await admin.callsForApplications.listCallForApplicationsAttachments({
        path: { callId: id },
        throwOnError: true,
      });

      const response = await download(
        `/api/public/v1/calls-for-applications/${id}/documents/${attachments.items[0]?.id}`,
      );

      expect(response.status).toBe(404);
    },
  );

  publicTest(
    'should no longer let download the signed version of a call taken back from publication',
    async ({ download, expect, listPublished, signedCall, sql }) => {
      const { id } = await signedCall(generalCall);
      const { data } = await listPublished();
      const [signed] = data.items.find((item) => item.id === id)?.documents ?? [];
      // no action takes a call back from publication yet
      await sql`UPDATE nominations_context.call_for_applications SET status = 'UNPUBLISHED' WHERE id = ${id}`;

      const response = await download(signed?.url ?? '');

      expect(response.status).toBe(404);
    },
  );

  publicTest(
    'should tell the site to retry later, without caching, when the signed version is missing from the storage',
    async ({ download, expect, listPublished, signedCall, sql }) => {
      const { id } = await signedCall(generalCall);
      const { data } = await listPublished();
      const [signed] = data.items.find((item) => item.id === id)?.documents ?? [];
      // the e2e reach the database, not the storage: a path nothing was stored at stands for a lost object
      await sql`update files_context.files set path = array['lost', ${signed?.id ?? ''}] where id = ${signed?.id ?? ''}`;

      const response = await download(signed?.url ?? '');

      expect({
        cache: response.headers.get('cache-control'),
        retryAfter: response.headers.get('retry-after'),
        status: response.status,
      }).toEqual({ cache: 'no-store', retryAfter: '300', status: 503 });
    },
  );

  publicTest(
    'should not let download the signed version of a call under another call',
    async ({ download, expect, listPublished, signedCall }) => {
      const { id } = await signedCall(generalCall);
      const { id: other } = await signedCall(generalCall);
      const { data } = await listPublished();
      const [signed] = data.items.find((item) => item.id === other)?.documents ?? [];

      const response = await download(`/api/public/v1/calls-for-applications/${id}/documents/${signed?.id}`);

      expect(response.status).toBe(404);
    },
  );
});
