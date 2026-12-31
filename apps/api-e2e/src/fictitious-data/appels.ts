import type { CreateAppelACandidaturesDto } from '../generated/api/types.ts';
import type { TestSteps } from '../steps.ts';
import { attachmentForm } from '../utils/proposition-attachment.ts';
import type { CandidatSite } from './candidat-site.ts';
import { isoDayFromToday } from './dates.ts';
import { pdf } from './files.ts';

type Attachment = { name: string; type: 'OTHER' | 'SIGNED_DOCUMENT' | 'TEMPLATE_ANNEX' };
type Magistrat = { id: string };
type Period = { deadline: string; publishedOn: string };

const CONSEILLER = { adaptsLignesDirectricesDeGestion: false, fonction: 'CONSEILLER', profiled: false } as const;
const SIGNED_DOCUMENT: Attachment = { name: 'Appel à candidatures signé', type: 'SIGNED_DOCUMENT' };

export class FictitiousAppels {
  readonly #admin: TestSteps;
  readonly #agent: TestSteps;
  readonly #site: CandidatSite;

  constructor(admin: TestSteps, agent: TestSteps, site: CandidatSite) {
    this.#admin = admin;
    this.#agent = agent;
    this.#site = site;
  }

  async write(candidats: readonly Magistrat[], nominated: (Magistrat & { nominatedOn: Date }) | undefined) {
    const { data: form } = await this.#agent.appelsACandidatures.findAppelACandidaturesForm({ throwOnError: true });
    const juridictionIds = new Map(
      form.targetJuridictionTypes.map(({ juridictions, type }) => [type.id, juridictions.map(({ id }) => id)]),
    );
    const coursDAppel = juridictionIds.get('COUR_D_APPEL')!;
    const tribunaux = juridictionIds.get('TRIBUNAL_JUDICIAIRE')!;

    await this.#drafts(tribunaux);
    await this.#courDeCassation(candidats.slice(0, 24));
    await this.#outdatedSignedVersion(coursDAppel, candidats.slice(24, 32));
    await this.#tribunauxJudiciaires(tribunaux.slice(0, 4), candidats.slice(32, 44));
    await this.#withoutCandidature(tribunaux.slice(4, 7));
    if (nominated) await this.#closed(tribunaux.slice(0, 2), nominated);
  }

  async #drafts(tribunaux: readonly string[]): Promise<void> {
    await this.#create({ comment: 'Dates à confirmer avec la formation du siège.', type: 'GENERAL' });

    const generated = await this.#create({
      deadline: isoDayFromToday(50),
      lignesDirectricesDeGestionAdaptations: tribunaux.slice(7, 8),
      publishedOn: isoDayFromToday(10),
      targetJuridictions: tribunaux.slice(7, 10),
      type: 'SPECIFIC',
    });
    await this.#generateDocument(generated, { deadline: isoDayFromToday(50), publishedOn: isoDayFromToday(10) });

    const signed = await this.#create({
      deadline: isoDayFromToday(40),
      publishedOn: isoDayFromToday(3),
      targetPostes: [{ ...CONSEILLER, precision: 'Droit de la famille', profiled: true }],
      type: 'CCASS',
    });
    await this.#generateDocument(signed, { deadline: isoDayFromToday(40), publishedOn: isoDayFromToday(3) });
    await this.#attach(signed, SIGNED_DOCUMENT);
    await this.#withdrawPosteProfile(signed);
  }

  /** enough candidatures on a poste to scroll, with everything a candidat can type */
  async #courDeCassation(candidats: readonly Magistrat[]): Promise<void> {
    const period = { deadline: isoDayFromToday(20), publishedOn: isoDayFromToday(-10) };
    const id = await this.#publish(
      {
        ...period,
        targetPostes: [
          CONSEILLER,
          { ...CONSEILLER, precision: 'Contentieux de la sécurité sociale', profiled: true },
          { ...CONSEILLER, chambre: 'CRIMINELLE', fonction: 'PRESIDENT_DE_CHAMBRE' },
          { ...CONSEILLER, adaptsLignesDirectricesDeGestion: true, fonction: 'CONSEILLER_REFERENDAIRE' },
        ],
        type: 'CCASS',
      },
      period,
      [
        { name: 'Modèle de lettre de candidature', type: 'TEMPLATE_ANNEX' },
        { name: 'Calendrier prévisionnel', type: 'OTHER' },
      ],
    );

    const { data } = await this.#agent.appelsACandidatures.findAppelACandidatures({
      path: { appelId: id },
      throwOnError: true,
    });
    const [first, ...others] = data.appel.targetPostes;
    const attachment = await this.#site.sendAttachment('Curriculum vitæ et lettre de motivation');

    for (const [index, { id: magistratId }] of candidats.entries()) {
      const isDetailed = index % 6 === 0;
      const isWithOthers = index % 5 === 4;
      await this.#site.send(
        {
          appelACandidatures: { id },
          attachment: index % 3 === 0 ? attachment : null,
          comment: isDetailed ? 'Je suis disponible pour un entretien à partir du mois prochain.' : null,
          magistrat: { id: magistratId },
          magistratStatus: index % 7 === 3 ? 'UNVERIFIED' : 'VERIFIED',
          priorProfession: isDetailed
            ? { endedOn: '2012-08-31', profession: 'Avocat', workplace: 'Barreau de Lyon' }
            : null,
          relatedMagistrats: isDetailed ? [{ firstName: 'Claire', lastName: 'Exemple', relationship: 'Sœur' }] : [],
          spouse: isDetailed ? { profession: 'Médecin', workplace: 'Lyon' } : null,
          target: { id: isWithOthers ? others[index % others.length]!.id : first!.id },
        },
        { withdrawn: index % 8 === 5 },
      );
    }
  }

  /** what an administrator changes once the appel is published leaves its signed version behind */
  async #outdatedSignedVersion(coursDAppel: readonly string[], candidats: readonly Magistrat[]): Promise<void> {
    const period = { deadline: isoDayFromToday(25), publishedOn: isoDayFromToday(-20) };
    const body = { ...period, targetJuridictionTypes: ['COUR_D_APPEL'], type: 'GENERAL' } as const;
    const id = await this.#publish({ ...body, targetJuridictionTypes: [...body.targetJuridictionTypes] }, period);
    for (const [index, magistrat] of candidats.entries()) {
      await this.#site.send({
        appelACandidatures: { id },
        magistrat: { id: magistrat.id },
        target: { id: coursDAppel[Math.floor(index / 3)]! },
      });
    }

    await this.#admin.appelsACandidatures.updateAppelACandidatures({
      body: {
        ...period,
        deadline: isoDayFromToday(32),
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { appelId: id },
      throwOnError: true,
    });
  }

  /** only a few tribunaux: the others show in the veille des postes that they have no candidature */
  async #tribunauxJudiciaires(targetJuridictions: string[], candidats: readonly Magistrat[]): Promise<void> {
    const period = { deadline: isoDayFromToday(15), publishedOn: isoDayFromToday(-12) };
    const id = await this.#publish({ ...period, targetJuridictions, type: 'SPECIFIC' }, period);
    for (const [index, magistrat] of candidats.entries()) {
      await this.#site.send({
        appelACandidatures: { id },
        magistrat: { id: magistrat.id },
        // a different count for each: 1, 3, 5 then 3
        target: { id: targetJuridictions[Math.floor(Math.sqrt(index))]! },
      });
    }
  }

  async #withoutCandidature(targetJuridictions: string[]): Promise<void> {
    const period = { deadline: isoDayFromToday(28), publishedOn: isoDayFromToday(-2) };
    await this.#publish({ ...period, targetJuridictions, type: 'SPECIFIC' }, period);
  }

  /** the nomination of the magistrat closes the candidature: the dates follow the one LOLFI gives */
  async #closed(
    targetJuridictions: string[],
    { id: magistratId, nominatedOn }: Magistrat & { nominatedOn: Date },
  ): Promise<void> {
    const daysBeforeNomination = (days: number) => {
      const date = new Date(nominatedOn);
      date.setUTCDate(date.getUTCDate() - days);
      return date.toISOString();
    };
    const publishedOn = daysBeforeNomination(60).slice(0, 10);
    const open = { deadline: isoDayFromToday(5), publishedOn };
    const id = await this.#publish({ ...open, targetJuridictions, type: 'SPECIFIC' }, open);
    await this.#site.send({
      appelACandidatures: { id },
      magistrat: { id: magistratId },
      submittedAt: daysBeforeNomination(40),
      target: { id: targetJuridictions[0]! },
    });

    // an appel past its deadline can no longer be published: it is over once published
    await this.#admin.appelsACandidatures.updateAppelACandidatures({
      body: { deadline: daysBeforeNomination(20).slice(0, 10), publishedOn, targetJuridictions, type: 'SPECIFIC' },
      path: { appelId: id },
      throwOnError: true,
    });
  }

  async #create(body: CreateAppelACandidaturesDto): Promise<string> {
    const { data } = await this.#agent.appelsACandidatures.createAppelACandidatures({ body, throwOnError: true });
    return data.id;
  }

  async #publish(
    body: CreateAppelACandidaturesDto,
    period: Period,
    annexes: readonly Attachment[] = [],
  ): Promise<string> {
    const id = await this.#create(body);
    await this.#generateDocument(id, period);
    // only an administrator changes an appel once published
    for (const attachment of [...annexes, SIGNED_DOCUMENT]) await this.#attach(id, attachment);
    await this.#agent.appelsACandidatures.publishAppelACandidatures({
      body: period,
      path: { appelId: id },
      throwOnError: true,
    });

    return id;
  }

  async #generateDocument(appelId: string, period: Period): Promise<void> {
    await this.#agent.appelsACandidatures.generateAppelACandidaturesDocument({
      body: { ...period, date: period.publishedOn },
      path: { appelId },
      throwOnError: true,
    });
  }

  async #attach(appelId: string, { name, type }: Attachment): Promise<void> {
    await this.#agent.appelsACandidatures.addAppelACandidaturesAttachments({
      body: { files: [pdf(name)], form: attachmentForm({ type }) },
      path: { appelId },
      throwOnError: true,
    });
  }

  async #withdrawPosteProfile(appelId: string): Promise<void> {
    const { data } = await this.#agent.appelsACandidatures.findAppelACandidatures({
      path: { appelId },
      throwOnError: true,
    });
    await this.#agent.appelsACandidatures.withdrawPosteProfile({
      path: { posteProfileId: data.appel.targetPostes[0]!.posteProfileId! },
      throwOnError: true,
    });
  }
}
