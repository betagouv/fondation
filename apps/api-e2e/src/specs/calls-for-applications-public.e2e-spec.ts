import { test } from '../fixtures.ts';
import { callsForApplications } from '../generated/api/sdk.ts';
import { makeFile } from '../utils/files.ts';
import { attachmentForm } from '../utils/nomination-file-attachment.ts';
import { jurisdictions } from '../utils/seed.ts';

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

  publicTest(
    'should list the template the Secrétariat général validated, as the file Fondation keeps',
    async ({ agent, callWithValidatedDocument, download, expect, listPublished }) => {
      const id = await callWithValidatedDocument(generalCall);
      const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
        path: { callId: id },
        throwOnError: true,
      });
      const { data: validated } = await agent.files.getFileByFileUrl({
        parseAs: 'blob',
        path: { fileUrlId: new URL(document.pdfUrl!).pathname.split('/').at(-1)! },
        throwOnError: true,
      });
      // the contract of the route names no content
      const validatedContent = Buffer.from(await (validated as Blob).arrayBuffer());

      const { data } = await listPublished();
      const documents = data.items.find((item) => item.id === id)?.documents ?? [];
      const response = await download(documents[0]?.url ?? '');

      expect({
        cache: response.headers.get('cache-control'),
        content: Buffer.from(await response.arrayBuffer()).equals(validatedContent),
        disposition: response.headers.get('content-disposition'),
        documents,
        type: response.headers.get('content-type'),
      }).toEqual({
        cache: 'private, max-age=300',
        content: true,
        disposition:
          'attachment; filename="Appel à candidatures général - 06-01-2020.pdf"; ' +
          "filename*=UTF-8''Appel%20%C3%A0%20candidatures%20g%C3%A9n%C3%A9ral%20-%2006-01-2020.pdf",
        documents: [
          {
            id: expect.any(String),
            name: 'Appel à candidatures général - 06-01-2020.pdf',
            type: { id: 'TEMPLATE', label: 'Trame' },
            updatedAt: expect.any(String),
            url: `/api/public/v1/calls-for-applications/${id}/documents/${documents[0]?.id}`,
          },
        ],
        type: 'application/pdf',
      });
    },
  );

  publicTest(
    'should list the annex of the template after it and let download it, in its own format',
    async ({ attach, callWithValidatedDocument, download, expect, listPublished }) => {
      const id = await callWithValidatedDocument(generalCall);
      const annex = makeFile({ name: 'Fiche de poste.png', type: 'image/png' });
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
          { name: 'Appel à candidatures général - 06-01-2020.pdf', type: { id: 'TEMPLATE', label: 'Trame' } },
          { name: 'Fiche de poste.png', type: { id: 'ANNEX', label: 'Annexe' } },
        ],
        type: 'image/png',
      });
    },
  );

  publicTest(
    'should list the annexes added together in the order Fondation lists them',
    async ({ admin, callWithValidatedDocument, expect, listPublished, sql }) => {
      const id = await callWithValidatedDocument(generalCall);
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
    async ({ admin, attach, callWithValidatedDocument, download, expect, listPublished }) => {
      const id = await callWithValidatedDocument(generalCall);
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
    async ({ admin, attach, callWithValidatedDocument, download, expect }) => {
      const id = await callWithValidatedDocument(generalCall);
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
    'should no longer let download the template of a call taken back from publication',
    async ({ callWithValidatedDocument, download, expect, listPublished, sql }) => {
      const id = await callWithValidatedDocument(generalCall);
      const { data } = await listPublished();
      const [template] = data.items.find((item) => item.id === id)?.documents ?? [];
      // no action takes a call back from publication yet
      await sql`UPDATE nominations_context.call_for_applications SET status = 'UNPUBLISHED' WHERE id = ${id}`;

      const response = await download(template?.url ?? '');

      expect(response.status).toBe(404);
    },
  );

  publicTest(
    'should tell the site to retry later, without caching, when the template is missing from the storage',
    async ({ callWithValidatedDocument, download, expect, listPublished, sql }) => {
      const id = await callWithValidatedDocument(generalCall);
      const { data } = await listPublished();
      const [template] = data.items.find((item) => item.id === id)?.documents ?? [];
      // the e2e reach the database, not the storage: a path nothing was stored at stands for a lost object
      await sql`update files_context.files set path = array['lost', ${template?.id ?? ''}] where id = ${template?.id ?? ''}`;

      const response = await download(template?.url ?? '');

      expect({
        cache: response.headers.get('cache-control'),
        retryAfter: response.headers.get('retry-after'),
        status: response.status,
      }).toEqual({ cache: 'no-store', retryAfter: '300', status: 503 });
    },
  );

  publicTest(
    'should not let download the template of a call under another call',
    async ({ callWithValidatedDocument, download, expect, listPublished }) => {
      const id = await callWithValidatedDocument(generalCall);
      const other = await callWithValidatedDocument(generalCall);
      const { data } = await listPublished();
      const [template] = data.items.find((item) => item.id === other)?.documents ?? [];

      const response = await download(`/api/public/v1/calls-for-applications/${id}/documents/${template?.id}`);

      expect(response.status).toBe(404);
    },
  );
});
