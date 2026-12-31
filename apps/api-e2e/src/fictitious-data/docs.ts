import type { CreateOrUpdateNoticeDeRestitutionDto } from '../generated/api/types.ts';
import type { TestSteps } from '../steps.ts';
import { dayFromToday } from './dates.ts';
import type { Session } from './sessions.ts';

type Signataires = { presidentDeSeanceId: string; representantDsjId: string; secretaireDeSeanceId: string };
type DocStatus = 'DRAFT' | 'VALIDATED';

/** the documents of the séances of a formation, all signed by the same people */
export class SeanceDocs {
  readonly #signataires: Signataires;
  readonly #steps: TestSteps;

  private constructor(signataires: Signataires, steps: TestSteps) {
    this.#signataires = signataires;
    this.#steps = steps;
  }

  static async signedBy(
    steps: TestSteps,
    { president, secretaireGeneral }: { president: { id: string }; secretaireGeneral: { id: string } },
  ): Promise<SeanceDocs> {
    const name = 'Mme Diane Lachancellerie, sous-directrice';
    const { data: known } = await steps.docs.searchRepresentantDsj({ query: { search: name }, throwOnError: true });
    // the reset of the base keeps the représentants
    const representant =
      known.items.find((item) => item.name === name) ??
      (await steps.docs.createRepresentantDsj({ body: { name }, throwOnError: true })).data;

    return new SeanceDocs(
      {
        presidentDeSeanceId: president.id,
        representantDsjId: representant.id,
        secretaireDeSeanceId: secretaireGeneral.id,
      },
      steps,
    );
  }

  async ordreDuJour(
    session: Session,
    propositions: readonly { id: string }[],
    { seanceInDays, status }: { seanceInDays: number; status: DocStatus },
  ): Promise<string> {
    const { data } = await this.#steps.docs.createOrdreDuJour({
      body: {
        date: dayFromToday(seanceInDays - 7),
        presidentDeSeanceId: this.#signataires.presidentDeSeanceId,
        propositionIds: propositions.map(({ id }) => id),
        seanceDate: dayFromToday(seanceInDays),
      },
      path: { sessionId: session.id },
      throwOnError: true,
    });
    if (status === 'VALIDATED') {
      await this.#steps.docs.validateOrdreDuJour({ path: { ordreDuJourId: data.id }, throwOnError: true });
    }

    return data.id;
  }

  async retouchOrdreDuJour(ordreDuJourId: string): Promise<void> {
    const { data } = await this.#steps.docs.detailsOrdreDuJourDocumentBlocks({
      path: { ordreDuJourId },
      throwOnError: true,
    });
    const [block] = data.blocks;

    await this.#steps.docs.editOrdreDuJourPropositionBlock({
      body: { html: `${block!.html}<p>Examen avancé en début de séance.</p>`, outdated: false },
      path: { ordreDuJourId, propositionId: block!.id },
      throwOnError: true,
    });
  }

  async procesVerbal(
    session: Session,
    ordreDuJourId: string,
    { seanceInDays, status }: { seanceInDays: number; status: DocStatus },
  ): Promise<void> {
    const { data } = await this.#steps.docs.createProcesVerbal({
      body: {
        ...this.#signataires,
        absentMembreIds: [],
        hasRenunciation: true,
        ordreDuJourId,
        seanceDate: dayFromToday(seanceInDays),
        seanceEndingTime: { hours: 12, minutes: 15 },
        seanceTime: { hours: 9, minutes: 30 },
      },
      path: { sessionId: session.id },
      throwOnError: true,
    });
    if (status === 'VALIDATED') {
      await this.#steps.docs.validateProcesVerbal({ path: { procesVerbalId: data.id }, throwOnError: true });
    }
  }

  async notice(
    ordreDuJourId: string,
    {
      absentMembres = [],
      seanceInDays,
      status,
    }: { seanceInDays: number; status: DocStatus | 'RESTITUEE' } & Partial<
      Pick<CreateOrUpdateNoticeDeRestitutionDto, 'absentMembres'>
    >,
  ): Promise<void> {
    const { data } = await this.#steps.docs.createNoticeDeRestitution({
      body: {
        ...this.#signataires,
        absentMembres,
        date: dayFromToday(seanceInDays),
        hasRenunciation: true,
        ordresDuJour: [{ comment: null, id: ordreDuJourId }],
        time: { hours: 14, minutes: 30 },
      },
      throwOnError: true,
    });
    if (status === 'DRAFT') return;

    const path = { noticeDeRestitutionId: data.id };
    // the notice holds no text until it is read, and the pdf has none without it
    await this.#steps.docs.generateNoticeDeRestitutionHtml({ path, throwOnError: true });
    await this.#steps.docs.validateNoticeDeRestitution({ path, throwOnError: true });
    if (status === 'RESTITUEE') {
      await this.#steps.docs.restituerNoticeDeRestitution({
        body: { endTime: { hours: 15, minutes: 45 } },
        path,
        throwOnError: true,
      });
    }
  }
}
