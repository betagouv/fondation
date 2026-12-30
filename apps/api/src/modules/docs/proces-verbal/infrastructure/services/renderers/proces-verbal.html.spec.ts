import { load } from 'cheerio';

import { DateOnly } from '../../../../../../utils/date-only';
import { makeId } from '../../../../../../utils/id';
import { ProcesVerbalMembre } from '../../../domain/proces-verbal-membre';
import { ProcesVerbalMembresList } from '../../../domain/proces-verbal-membre-list';
import { ProcesVerbalPresidentDeSeance } from '../../../domain/proces-verbal-president-de-seance';
import { ProcesVerbalSecretaireDeSeance } from '../../../domain/proces-verbal-secretaire-de-seance';
import { ProcesVerbalSessionMeeting } from '../../../domain/proces-verbal-session-meeting';

import { procesVerbalBlocks, ProcesVerbalRenderContext, procesVerbalTemplate } from './proces-verbal.html';

const EMPTY_NOTE = { editedAt: null, editedBy: null, generatedHtml: null, html: null, outdatedBy: null };

describe('procesVerbalTemplate', () => {
  const baseContext = {
    hasRenouncement: true,
    membres: ProcesVerbalMembresList.from([
      ProcesVerbalMembre.from({
        expectedFormation: 'SIEGE',
        firstName: 'marguerite',
        fonctionAuCsm: null,
        gender: 'FEMALE',
        id: 'm2',
        isAbsent: false,
        lastName: 'perey',
        role: 'MEMBRE_DU_SIEGE',
        sort: 1,
        titre: 'conservatrice du musée du Jeu de Paume',
      }),
      ProcesVerbalMembre.from({
        expectedFormation: 'SIEGE',
        firstName: 'sophie',
        fonctionAuCsm: null,
        gender: 'FEMALE',
        id: 'm3',
        isAbsent: false,
        lastName: 'germain',
        role: 'MEMBRE_DU_SIEGE',
        sort: 2,
        titre: null,
      }),
    ]),

    ordreDuJour: {
      date: DateOnly.fromJson({ day: 1, month: 7, year: 2026 }),
      formation: 'SIEGE',
      id: makeId('OrdreDuJourId'),
      propositionCount: 5,
    },
    ordreDuJourPropositionTexts: new Map<
      string,
      { at: Date | null; by: { id: string; name: string } | null; html: string }
    >(),
    presidentDeSeance: ProcesVerbalPresidentDeSeance.from({
      expectedFormation: 'SIEGE',
      firstName: 'irène',
      fonctionAuCsm: 'PRESIDENT_SIEGE',
      gender: 'FEMALE',
      id: 'm1',
      lastName: 'joliot-curie',
      role: 'MEMBRE_DU_SIEGE',
      sort: 0,
      titre: 'co-fondatrice du réseau Action PTT',
    }),

    propositionOrdresDuJour: new Map<string, string>(),
    propositions: [
      {
        currentGrade: 'G3',
        currentPoste: "présidente à la cour d'Appel de Lyon",
        id: 0n,
        issue: 'AVIS_CONFORME_OU_FAVORABLE',
        name: 'MME Françoise BARRÉ-SINOUSSI',
        note: EMPTY_NOTE,
        number: 100_0,
        propositionId: makeId('PropositionId', 'proposition-0'),
        rapporteurs: ['MME Marguerite PEREY'],
        targetedGrade: 'G3',
        targetedPoste: `présidente à la cour d'appel de Grenoble`,
      },
      {
        currentGrade: 'G3',
        currentPoste: "présidente à la cour d'Appel de Amiens",
        id: 1n,
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
        name: 'MME Jacqueline FERRAND',
        note: EMPTY_NOTE,
        number: 100_1,
        propositionId: makeId('PropositionId', 'proposition-1'),
        rapporteurs: ['MME Sophie GERMAIN'],
        targetedGrade: 'G3',
        targetedPoste: `présidente à la cour d'appel de Reims`,
      },
      {
        currentGrade: 'G3',
        currentPoste: "président à la cour d'Appel de Valence",
        id: 2n,
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
        name: 'MME Barbara McCLINTOCK',
        note: EMPTY_NOTE,
        number: 100_2,
        propositionId: makeId('PropositionId', 'proposition-2'),
        rapporteurs: ['MME Marguerite PEREY'],
        targetedGrade: 'G3',
        targetedPoste: `président à la cour d'appel de Riom`,
      },
      {
        currentGrade: 'G3',
        currentPoste: "présidente à la cour d'Appel de Lille",
        id: 3n,
        issue: 'SURSIS_A_STATUER',
        name: 'MME Marthe GAUTIER',
        note: EMPTY_NOTE,
        number: 100_3,
        propositionId: makeId('PropositionId', 'proposition-3'),
        rapporteurs: ['MME Irène JOLIOT-CURIE'],
        targetedGrade: 'G3',
        targetedPoste: `présidente à la cour d'appel de Marseille`,
      },
      {
        currentGrade: 'G3',
        currentPoste: "présidente à la cour d'Appel de Strasbourg",
        id: 4n,
        issue: 'RETRAIT',
        name: 'MME Marthe GAUTIER',
        note: EMPTY_NOTE,
        number: 100_4,
        propositionId: makeId('PropositionId', 'proposition-4'),
        rapporteurs: ['MME Sophie GERMAIN'],
        targetedGrade: 'G3',
        targetedPoste: `présidente à la cour d'appel de Dijon`,
      },
    ],
    representantDsj: 'MME Marie CURIE, représentante de la DSJ',

    secretaireDeSeance: ProcesVerbalSecretaireDeSeance.from({
      firstName: 'ada',
      fonctionAuCsm: 'SECRETAIRE_GENERAL',
      gender: 'FEMALE',
      id: 's1',
      lastName: 'lovelace',
      role: 'SECRETARIAT_GENERAL',
      titre: null,
    }),

    session: { id: makeId('SessionId'), date: DateOnly.fromJson({ day: 22, month: 6, year: 2026 }) },
    sessionMeeting: ProcesVerbalSessionMeeting.from({
      date: DateOnly.fromJson({ day: 1, month: 7, year: 2026 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    }),

    userDefinedBlocks: {
      issues: {},
      propositions: {},
      intro: undefined,
      conclusion: undefined,
    },
  } as const satisfies ProcesVerbalRenderContext;

  it('should render', () => {
    const $ = load(procesVerbalTemplate.render(baseContext));
    expect($('main').html()).toMatchSnapshot();
  });

  it('reads a name written in HTML as text', () => {
    const name = '<img src=x onerror=alert(1)>';
    const $ = load(
      procesVerbalTemplate.render({
        ...baseContext,
        propositions: baseContext.propositions.map((proposition) => ({ ...proposition, name })),
      }),
    );

    expect($('main img')).toHaveLength(0);
    expect($('main ol strong').first().text()).toBe(name);
  });

  it('should not display the renouncement when false', () => {
    const $ = load(procesVerbalTemplate.render({ ...baseContext, hasRenouncement: false }));

    expect($('main').html()).not.toContain(`indique renoncer au délai de convocation`);
  });

  it('should speak of a single proposition when the ordre du jour holds only one', () => {
    const $ = load(
      procesVerbalTemplate.render({
        ...baseContext,
        ordreDuJour: { ...baseContext.ordreDuJour, propositionCount: 1 },
      }),
    );

    expect($('main').text()).toContain(`de l'avis émis par le Conseil sur la proposition figurant`);
  });

  it('names the président de séance with their civility in the introduction', () => {
    const c = baseContext.presidentDeSeance;
    const presidentDeSeance = new ProcesVerbalPresidentDeSeance(
      c.id,
      'rémi',
      'boureau',
      'MALE',
      'Président de chambre honoraire',
      c.fonctionAuCsm,
    );

    const $ = load(procesVerbalTemplate.render({ ...baseContext, presidentDeSeance }));

    expect($('main p:contains("Sous la présidence")').text()).toBe(
      'Sous la présidence de M.\u00A0Rémi\u00A0BOUREAU, président de chambre honoraire, président de la formation, en présence de\u00A0:',
    );
  });

  it('should include non president membres in end-time', () => {
    const c = baseContext.presidentDeSeance;
    const presidentDeSeance = new ProcesVerbalPresidentDeSeance(
      c.id,
      c.firstName,
      c.lastName,
      c.gender,
      null, // titre
      null, // fonctionAuCsm
    );

    const $ = load(
      procesVerbalTemplate.render({
        ...baseContext,
        presidentDeSeance,
      }),
    );

    expect($('.end-time').html()).toMatchSnapshot();
  });

  it('prefer the user defined version of a paragraph', () => {
    const $ = load(
      procesVerbalTemplate.render({
        ...baseContext,
        userDefinedBlocks: {
          ...baseContext.userDefinedBlocks,
          propositions: {
            [makeId('PropositionId', 'proposition-4')]: {
              html: /* html */ `<p><strong>MME Marthe GAUTIER</strong>, a vu son paragraphe subir une modification</p>`,
              isOutdated: false,
              editedAt: null,
              editedBy: null,
              fromOrdreDuJour: false,
            },
          },
        },
      }),
    );

    const html = $.html();
    expect(html).not.toContain(
      /* html */ `<strong>MME Marthe GAUTIER</strong>, actuellement présidente à la cour d'Appel de Strasbourg (G3)`,
    );
    expect(html).toContain(
      /* html */ `<strong>MME Marthe GAUTIER</strong>, a vu son paragraphe subir une modification`,
    );
  });

  it('should write the note under the paragraph of its proposition', () => {
    const note = { ...EMPTY_NOTE, html: '<p>Une information propre au PV</p>' };
    const $ = load(
      procesVerbalTemplate.render({
        ...baseContext,
        propositions: baseContext.propositions.map((proposition, index) => ({
          ...proposition,
          note: index === 0 ? note : EMPTY_NOTE,
        })),
      }),
    );

    expect($('main ol li:contains("BARRÉ-SINOUSSI")').html()).toContain(
      /* html */ `au rapport de MME Marguerite PEREY.<p>Une information propre au PV</p>`,
    );
    expect($('main ol p:contains("Une information propre au PV")')).toHaveLength(1);
  });

  it('should not credit the reader for a block reading as the procès-verbal proposes', () => {
    const [proposition] = baseContext.propositions;
    const proposed = Array.from(procesVerbalBlocks(baseContext)).find(
      (block) => block.kind === 'proposition' && block.propositionId === proposition.propositionId,
    );
    if (proposed?.kind !== 'proposition') throw new Error(`${proposition.propositionId} has no block`);

    const blocks = Array.from(
      procesVerbalBlocks({
        ...baseContext,
        userDefinedBlocks: {
          ...baseContext.userDefinedBlocks,
          propositions: {
            [proposition.propositionId!]: {
              // the editor gives the text back wrapped and spaced its own way
              html: `<p>${proposed.html}</p>`,
              isOutdated: false,
              editedAt: new Date('2026-09-21T08:18:00Z'),
              editedBy: null,
              fromOrdreDuJour: true,
            },
          },
        },
      }),
    );

    const stored = blocks.find(
      (block) => block.kind === 'proposition' && block.propositionId === proposition.propositionId,
    );

    expect(stored).toMatchObject({ edited: false, editedAt: null, fromOrdreDuJour: false });
  });

  it('should credit the reader for a section written by hand', () => {
    const blocks = Array.from(
      procesVerbalBlocks({
        ...baseContext,
        userDefinedBlocks: {
          ...baseContext.userDefinedBlocks,
          issues: {
            RETRAIT: {
              intro: { html: '<p>Une section écrite à la main</p>', isOutdated: false },
              title: { html: 'Un titre écrit à la main', isOutdated: false },
            },
          },
        },
      }),
    );

    const withdrawn = blocks.filter(
      (block) =>
        (block.kind === 'section-title' || block.kind === 'section-intro') && block.issue === 'RETRAIT',
    );
    expect(withdrawn).toMatchObject([{ edited: true }, { edited: true }]);
  });

  it('should order propositions', () => {
    const blocks = Array.from(
      procesVerbalBlocks({
        ...baseContext,
        propositions: [1, 2, 0].map((x) => ({
          ...baseContext.propositions[x]!,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
        })),
      }),
    );

    expect(
      blocks.filter((block) => block.kind === 'proposition').map(({ propositionId }) => propositionId),
    ).toEqual([
      baseContext.propositions[0].propositionId,
      baseContext.propositions[1].propositionId,
      baseContext.propositions[2].propositionId,
    ]);
  });
});
