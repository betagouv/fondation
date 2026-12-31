import { targetPoste, test, uniquePrecision } from '../fixtures.ts';
import { appelsACandidatures } from '../generated/api/sdk.ts';
import { makeFile } from '../utils/files.ts';
import { attachmentForm } from '../utils/proposition-attachment.ts';
import { juridictions } from '../utils/seed.ts';

const publicTest = test
  .extend('site', ({ apiClients }) => apiClients.authenticated({ scopes: ['appels-a-candidatures:read'] }))
  .extend(
    'listPublished',
    ({ site }) =>
      () =>
        appelsACandidatures.listPublishedAppelsACandidatures({ client: site.http, throwOnError: true }),
  )
  .extend(
    'download',
    ({ baseUrl, site }) =>
      (url: string) =>
        fetch(`${baseUrl}${url}`, { headers: { Authorization: `Bearer ${site.token}` } }),
  )
  /** by an administrator: only one changes a published appel */
  .extend('attach', ({ admin }) => async (appelId: string, type: 'OTHER' | 'TEMPLATE_ANNEX', file: File) => {
    await admin.appelsACandidatures.addAppelACandidaturesAttachments({
      body: { files: [file], form: attachmentForm({ type }) },
      path: { appelId },
      throwOnError: true,
    });
  });

const generalAppel = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' } as const;

publicTest.describe('public appels à candidatures routes', () => {
  publicTest(
    'should list a published specific appel with the head of each juridiction it targets, without its comment',
    async ({ expect, listPublished, publishedAppel }) => {
      const id = await publishedAppel({
        comment: 'Interne au CSM',
        deadline: '2100-01-15',
        lignesDirectricesDeGestionAdaptations: ['TJ  GRASSE'],
        publishedOn: '2020-01-06',
        targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
        type: 'SPECIFIC',
      });

      const { data, response } = await listPublished();

      expect({
        appel: data.items.find((appel) => appel.id === id),
        cache: response.headers.get('cache-control'),
      }).toEqual({
        appel: {
          deadline: '2100-01-15',
          documents: [],
          id,
          period: { id: 'ONGOING', label: 'En cours' },
          publishedOn: '2020-01-06',
          target: {
            juridictions: [
              {
                ...juridictions['CA  LYON'],
                adaptsLignesDirectricesDeGestion: false,
                fonction: { id: 'PREMIER_PRESIDENT', label: 'Premier président' },
              },
              {
                adaptsLignesDirectricesDeGestion: true,
                fonction: { id: 'PRESIDENT', label: 'Président' },
                id: 'TJ  GRASSE',
                label: 'Tribunal judiciaire de Grasse',
              },
            ],
            // as Fondation shows it: the juridictions in the protocol order
            label: "Cour d'appel de Lyon et Tribunal judiciaire de Grasse",
            postes: [],
          },
          type: { id: 'SPECIFIC', label: 'Spécifique' },
          updatedAt: expect.any(String),
        },
        cache: 'private, max-age=300',
      });
    },
  );

  publicTest(
    "should list a past general appel with the head of every cour d'appel and tribunal judiciaire",
    async ({ expect, listPublished, publishedAppel }) => {
      const id = await publishedAppel({ deadline: '2020-01-31', publishedOn: '2020-01-06', type: 'GENERAL' });

      const { data } = await listPublished();

      const appel = data.items.find((item) => item.id === id);
      expect(appel?.period).toEqual({ id: 'PAST', label: 'Passé' });
      expect(appel?.target.juridictions).toContainEqual({
        adaptsLignesDirectricesDeGestion: false,
        fonction: { id: 'PRESIDENT', label: 'Président' },
        id: 'TJ  GRASSE',
        label: 'Tribunal judiciaire de Grasse',
      });
      expect(appel?.target.juridictions).not.toContainEqual(expect.objectContaining({ id: 'CC  PARIS' }));
    },
  );

  publicTest(
    'should list an appel of the Cour de cassation with each poste it targets, its chambre, its precision and its adaptation',
    async ({ expect, listPublished, postesOf, publishedAppel }) => {
      const precision = uniquePrecision('chargé de mission');
      const id = await publishedAppel({
        deadline: '2100-01-15',
        publishedOn: '2020-01-06',
        targetPostes: [
          targetPoste('CONSEILLER', { adaptsLignesDirectricesDeGestion: true, precision, profiled: true }),
          targetPoste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }),
        ],
        type: 'CCASS',
      });
      const postes = await postesOf(id);

      const { data } = await listPublished();

      expect(data.items.find((item) => item.id === id)?.target).toEqual({
        juridictions: [],
        label: 'Président de la chambre sociale et Conseiller (profilé)',
        postes: [
          {
            adaptsLignesDirectricesDeGestion: false,
            chambre: { id: 'SOCIALE', label: 'Chambre sociale' },
            fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
            id: postes.get('Président de la chambre sociale')!.id,
            label: 'Président de la chambre sociale',
            precision: null,
          },
          {
            adaptsLignesDirectricesDeGestion: true,
            chambre: null,
            fonction: { id: 'CONSEILLER', label: 'Conseiller' },
            id: postes.get('Conseiller (profilé)')!.id,
            label: 'Conseiller (profilé)',
            precision,
          },
        ],
      });
    },
  );

  publicTest(
    'should leave out an appel not published yet, or published ahead of its day',
    async ({ createAppel, expect, listPublished, publishedAppel }) => {
      const unpublished = await createAppel({ publishedOn: '2020-01-06', type: 'GENERAL' });
      const ahead = await publishedAppel({ publishedOn: '2099-01-06', type: 'GENERAL' });

      const { data } = await listPublished();

      expect(data.items.map(({ id }) => id)).not.toEqual(expect.arrayContaining([unpublished]));
      expect(data.items.map(({ id }) => id)).not.toEqual(expect.arrayContaining([ahead]));
    },
  );

  publicTest(
    'should list the version signed by the president of an appel published without a generated document',
    async ({ agent, createAppel, expect, listPublished }) => {
      const id = await createAppel(generalAppel);
      const path = { appelId: id };
      await agent.appelsACandidatures.addAppelACandidaturesAttachments({
        body: {
          files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
        },
        path,
        throwOnError: true,
      });
      await agent.appelsACandidatures.publishAppelACandidatures({
        body: { deadline: generalAppel.deadline, publishedOn: generalAppel.publishedOn },
        path,
        throwOnError: true,
      });

      const { data } = await listPublished();

      expect(data.items.find((item) => item.id === id)?.documents).toEqual([
        expect.objectContaining({ name: 'Appel signé.pdf', type: { id: 'APPEL', label: 'Appel à candidatures' } }),
      ]);
    },
  );

  publicTest(
    'should list the version of the appel its signataire signed, as the file Fondation keeps',
    async ({ download, expect, listPublished, signedAppel }) => {
      const { id, signed } = await signedAppel(generalAppel);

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
            type: { id: 'APPEL', label: 'Appel à candidatures' },
            updatedAt: expect.any(String),
            url: `/api/public/v1/appels-a-candidatures/${id}/documents/${documents[0]?.id}`,
          },
        ],
        type: 'application/pdf',
      });
    },
  );

  publicTest(
    'should list the annex of the appel after it and let download it',
    async ({ attach, download, expect, listPublished, signedAppel }) => {
      const { id } = await signedAppel(generalAppel);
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
          { name: 'Appel signé.pdf', type: { id: 'APPEL', label: 'Appel à candidatures' } },
          { name: 'Fiche de poste.pdf', type: { id: 'ANNEX', label: 'Annexe' } },
        ],
        type: 'application/pdf',
      });
    },
  );

  publicTest(
    'should list the annexes added together in the order Fondation lists them',
    async ({ admin, expect, listPublished, signedAppel, sql }) => {
      const { id } = await signedAppel(generalAppel);
      await admin.appelsACandidatures.addAppelACandidaturesAttachments({
        body: {
          files: [
            makeFile({ name: 'Annexe-1 fiche de poste.pdf', type: 'application/pdf' }),
            makeFile({ name: 'Annexe 2 calendrier.pdf', type: 'application/pdf' }),
          ],
          form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
        },
        path: { appelId: id },
        throwOnError: true,
      });
      // added together, whatever the time each insert took
      await sql`
        update files_context.files set created_at = '2026-12-07T09:00:00'
        where name in ('Annexe-1 fiche de poste.pdf', 'Annexe 2 calendrier.pdf')
          and id in (select file_id from appels_a_candidatures_context.appel_a_candidatures_attachment where appel_id = ${id})`;
      const { data: fondation } = await admin.appelsACandidatures.listAppelACandidaturesAttachments({
        path: { appelId: id },
        throwOnError: true,
      });

      const { data } = await listPublished();

      const [, ...annexes] = data.items.find((item) => item.id === id)?.documents ?? [];
      expect(annexes.map(({ name }) => name)).toEqual(fondation.items.map(({ name }) => name));
    },
  );

  publicTest(
    'should give a replaced annex under a new id, and move the updatedAt of the appel',
    async ({ admin, attach, download, expect, listPublished, signedAppel }) => {
      const { id } = await signedAppel(generalAppel);
      await attach(id, 'TEMPLATE_ANNEX', makeFile({ name: 'Fiche de poste.pdf', type: 'application/pdf' }));
      const { data: before } = await listPublished();
      const appel = before.items.find((item) => item.id === id);
      const [, replaced] = appel?.documents ?? [];

      await admin.appelsACandidatures.removeAppelACandidaturesAttachment({
        path: { appelId: id, fileId: replaced?.id ?? '' },
        throwOnError: true,
      });
      await attach(id, 'TEMPLATE_ANNEX', makeFile({ name: 'Fiche de poste.pdf', type: 'application/pdf' }));

      const { data: after } = await listPublished();
      const replacedAppel = after.items.find((item) => item.id === id);
      const [, replacing] = replacedAppel?.documents ?? [];
      const response = await download(replaced?.url ?? '');
      expect({
        appelUpdated: replacedAppel?.updatedAt !== appel?.updatedAt,
        newId: replacing !== undefined && replacing.id !== replaced?.id,
        replaced: response.status,
      }).toEqual({ appelUpdated: true, newId: true, replaced: 404 });
    },
  );

  publicTest(
    'should not let download an attachment the appel keeps for Fondation',
    async ({ admin, attach, download, expect, signedAppel }) => {
      const { id } = await signedAppel(generalAppel);
      await attach(id, 'OTHER', makeFile({ name: 'Note interne.pdf', type: 'application/pdf' }));
      const { data: attachments } = await admin.appelsACandidatures.listAppelACandidaturesAttachments({
        path: { appelId: id },
        throwOnError: true,
      });

      const response = await download(
        `/api/public/v1/appels-a-candidatures/${id}/documents/${attachments.items[0]?.id}`,
      );

      expect(response.status).toBe(404);
    },
  );

  publicTest(
    'should no longer let download the signed version of an appel taken back from publication',
    async ({ download, expect, listPublished, signedAppel, sql }) => {
      const { id } = await signedAppel(generalAppel);
      const { data } = await listPublished();
      const [signed] = data.items.find((item) => item.id === id)?.documents ?? [];
      // no action takes an appel back from publication yet
      await sql`UPDATE appels_a_candidatures_context.appel_a_candidatures SET status = 'UNPUBLISHED' WHERE id = ${id}`;

      const response = await download(signed?.url ?? '');

      expect(response.status).toBe(404);
    },
  );

  publicTest(
    'should tell the site to retry later, without caching, when the signed version is missing from the storage',
    async ({ download, expect, listPublished, signedAppel, sql }) => {
      const { id } = await signedAppel(generalAppel);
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
    'should not let download the signed version of an appel under another appel',
    async ({ download, expect, listPublished, signedAppel }) => {
      const { id } = await signedAppel(generalAppel);
      const { id: other } = await signedAppel(generalAppel);
      const { data } = await listPublished();
      const [signed] = data.items.find((item) => item.id === other)?.documents ?? [];

      const response = await download(`/api/public/v1/appels-a-candidatures/${id}/documents/${signed?.id}`);

      expect(response.status).toBe(404);
    },
  );
});
