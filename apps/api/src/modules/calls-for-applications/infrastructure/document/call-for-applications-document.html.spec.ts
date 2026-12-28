import { load } from 'cheerio';

import { DateOnly } from '../../../../utils/date-only';
import type { CourDeCassationPosition } from '../../../shared/cour-de-cassation-position.enum';
import type { TargetPosition } from '../../domain/target-position';

import { callForApplicationsDocumentHtml } from './call-for-applications-document.html';

const GENERAL = {
  date: new DateOnly(2026, 12, 3),
  deadline: new DateOnly(2027, 1, 15),
  edited: null,
  guidelinesAdaptations: [],
  presidentGender: 'FEMALE',
  recipients: [
    { gender: 'FEMALE', office: 'PROSECUTOR_GENERAL' },
    { gender: 'FEMALE', office: 'INSPECTION_HEAD' },
    { gender: 'MALE', office: 'TSA_PRESIDENT' },
    { gender: 'MALE', office: 'JUDICIAL_SERVICES_DIRECTOR' },
    { gender: 'FEMALE', office: 'ENM_DIRECTOR' },
    { gender: 'MALE', office: 'ENG_DIRECTOR' },
  ],
  signatory: {
    fonctionAuCsm: 'PRESIDENT_SIEGE',
    holder: {
      firstName: 'Claire',
      gender: 'FEMALE',
      lastName: 'Dupont',
      titre: 'première présidente de la Cour de cassation',
    },
  },
  targetJuridictions: [],
  targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
  targetPositions: [],
  title: "Premier président de cour d'appel et président de tribunal judiciaire",
  type: 'GENERAL',
} as const;

function linesOf(paragraph: string | null): string[] {
  return (paragraph ?? '').split('<br>').map((line) => load(line).text().replace(/\s+/g, ' ').trim());
}

describe('callForApplicationsDocumentHtml', () => {
  describe('of a general call', () => {
    const $ = load(callForApplicationsDocumentHtml(GENERAL));
    const blocks = $('.content').children();

    it('dates the document on the day chosen at its generation', () => {
      expect(blocks.first().text()).toBe('Paris, le 3 décembre 2026');
    });

    it('sends it from the president to the offices of the template in their order with their civility', () => {
      expect(linesOf(blocks.eq(1).html())).toEqual([
        "La présidente de la formation compétente à l'égard des magistrats du siège,",
        'à',
        'Madame la procureure générale près la Cour de cassation',
        "Madame la cheffe de l'inspection générale de la justice",
        "Mesdames et Messieurs les premiers présidents des cours d'appel",
        'Mesdames et Messieurs les procureurs généraux près lesdites cours (Métropole et outre-mer)',
        "Monsieur le président du tribunal supérieur d'appel",
        'Monsieur le directeur des services judiciaires',
        "Madame la directrice de l'École nationale de la magistrature",
        "Monsieur le directeur de l'École nationale des greffes",
      ]);
    });

    it('names the positions of the call in its object', () => {
      expect(blocks.eq(2).find('strong').last().text()).toBe(
        "premier président de cour d'appel et président de tribunal judiciaire",
      );
    });

    it.each([
      [
        ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        "aux fonctions de premier président de cour d'appel et de président de tribunal judiciaire, postes",
        'à des postes de premier président et de président ne doivent pas',
      ],
      [
        ['COUR_D_APPEL'],
        "aux fonctions de premier président de cour d'appel, postes",
        'à des postes de premier président ne doivent pas',
      ],
      [
        ['TRIBUNAL_JUDICIAIRE'],
        'aux fonctions de président de tribunal judiciaire, postes',
        'à des postes de président ne doivent pas',
      ],
    ] as const)('speaks of the heads of %j only', (targetJuridictionTypes, nominations, candidates) => {
      const text = load(callForApplicationsDocumentHtml({ ...GENERAL, targetJuridictionTypes }))('.content')
        .text()
        .replace(/\s+/g, ' ');

      expect(text).toContain(nominations);
      expect(text).toContain(candidates);
    });

    it('asks the candidates to inform the Council once before the deadline', () => {
      const text = $('.content').text().replace(/\s+/g, ' ');

      expect(text.match(/Il appartient aux personnes/g)).toHaveLength(1);
      expect($('.content > h2').prev().text().replace(/\s+/g, ' ').trim()).toBe(
        "Il appartient aux personnes souhaitant se porter candidates à ces fonctions d'en informer le Conseil avant le :",
      );
    });

    it('links the portail magistrature', () => {
      expect($('.content a').attr('href')).toBe(
        'http://lolfi.dsj.intranet.justice.gouv.fr/portail-magistrature/',
      );
      expect($('.content a').text()).toBe('portail magistrature');
    });

    it('prints the deadline at midnight and the signature of the president', () => {
      expect(linesOf($('.content > h2').html())).toEqual(['15 janvier 2027', 'Minuit']);
      expect($('.content > h3').text()).toMatch(/^Mme\sClaire\sDUPONT$/);
    });

    it('speaks of the president while no one holds the title', () => {
      const vacant = load(
        callForApplicationsDocumentHtml({
          ...GENERAL,
          signatory: { fonctionAuCsm: 'PRESIDENT_SIEGE', holder: null },
        }),
      );

      expect(vacant('.content > p').eq(1).text()).toMatch(/^\s*Le président de la formation/);
      expect(vacant('.content > h3').text()).toBe('');
    });

    it.each([
      [
        'présidente de chambre honoraire à la Cour de cassation',
        'MALE',
        [
          'La présidente de chambre honoraire à la Cour de cassation,',
          "suppléante le président de la formation compétente à l'égard des magistrats du siège,",
        ],
      ],
      [
        'avocate générale honoraire à la Cour de cassation',
        'FEMALE',
        [
          "L'avocate générale honoraire à la Cour de cassation,",
          "suppléante la présidente de la formation compétente à l'égard des magistrats du siège,",
        ],
      ],
      [
        '  Présidente de chambre honoraire à la Cour de cassation ',
        'FEMALE',
        [
          'La présidente de chambre honoraire à la Cour de cassation,',
          "suppléante la présidente de la formation compétente à l'égard des magistrats du siège,",
        ],
      ],
      [
        null,
        null,
        ["La présidente suppléante de la formation compétente à l'égard des magistrats du siège,"],
      ],
    ] as const)(
      'sends it from the président suppléant by the title %s who replaces a president of gender %s',
      (titre, presidentGender, sender) => {
        const bySuppleant = load(
          callForApplicationsDocumentHtml({
            ...GENERAL,
            presidentGender,
            signatory: {
              fonctionAuCsm: 'PRESIDENT_SUPPLEANT_SIEGE',
              holder: { ...GENERAL.signatory.holder, titre },
            },
          }),
        );

        expect(linesOf(bySuppleant('.content > p').eq(1).html()).slice(0, sender.length)).toEqual(sender);
        expect(bySuppleant('.content > h3').text()).toMatch(/^Mme\sClaire\sDUPONT$/);
      },
    );
    it('sends it from the président suppléant picked even while no account holds the title', () => {
      const vacant = load(
        callForApplicationsDocumentHtml({
          ...GENERAL,
          signatory: { fonctionAuCsm: 'PRESIDENT_SUPPLEANT_SIEGE', holder: null },
        }),
      );

      expect(vacant('.content > p').eq(1).text()).toMatch(/^\s*Le président suppléant de la formation/);
      expect(vacant('.content > h3').text()).toBe('');
    });
  });

  describe('of a specific call', () => {
    const TARBES = {
      codejur: 'TJ  TARBES',
      libelle: 'Tribunal judiciaire de Tarbes',
      typeJur: 'TJ',
      ville_jur: 'Tarbes',
    };
    const LIMOGES = {
      codejur: 'TJ  LIMOGES',
      libelle: 'Tribunal judiciaire de Limoges',
      typeJur: 'TJ',
      ville_jur: 'Limoges',
    };
    const GRENOBLE = {
      codejur: 'CA  GRENOBLE',
      libelle: "Cour d'appel de Grenoble",
      typeJur: 'CA',
      ville_jur: 'Grenoble',
    };
    type Juridiction = typeof TARBES;
    const textOf = (call: { guidelinesAdaptations?: Juridiction[]; targetJuridictions: Juridiction[] }) => {
      const $ = load(callForApplicationsDocumentHtml({ ...GENERAL, ...call, type: 'SPECIFIC' }));
      return $('.content > p')
        .map((_, paragraph) => $(paragraph).text().replace(/\s+/g, ' ').trim())
        .get();
    };

    it('opens like a general call with the date and the offices', () => {
      const $ = load(callForApplicationsDocumentHtml(GENERAL));
      const general = $('.content > p')
        .slice(0, 2)
        .map((_, paragraph) => $(paragraph).text().replace(/\s+/g, ' ').trim())
        .get();

      expect(textOf({ targetJuridictions: [TARBES] }).slice(0, 2)).toEqual(general);
    });

    it('speaks of one post in one juridiction', () => {
      expect(textOf({ targetJuridictions: [TARBES] }).slice(2)).toEqual([
        'Objet : Appel à candidatures pour le poste relevant du pouvoir de proposition du Conseil supérieur de la magistrature - président du tribunal judiciaire de Tarbes',
        "La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit prochainement établir une proposition de nomination à la fonction de président du tribunal judiciaire de Tarbes, poste susceptible de devenir vacant.",
        "Aucune inscription préalable au tableau d'avancement du troisième grade n'est exigée pour candidater.",
        'Il appartient aux personnes souhaitant se porter candidates à cette fonction de le faire avant le :',
        expect.stringContaining('portail magistrature'),
      ]);
    });

    it('speaks of one post in several juridictions', () => {
      expect(textOf({ targetJuridictions: [LIMOGES, TARBES] })[3]).toBe(
        "La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit prochainement établir des propositions de nomination à la fonction de président des tribunaux judiciaires de Limoges et de Tarbes, postes susceptibles de devenir vacants.",
      );
    });

    it('speaks of several posts with the juridictions of each', () => {
      const text = textOf({ targetJuridictions: [GRENOBLE, LIMOGES, TARBES] });

      expect(text[2]).toBe(
        "Objet : Appel à candidatures pour les postes relevant du pouvoir de proposition du Conseil supérieur de la magistrature - premier président de la cour d'appel de Grenoble et président des tribunaux judiciaires de Limoges et de Tarbes",
      );
      expect(text[3]).toContain(
        "des propositions de nomination aux fonctions de premier président de la cour d'appel de Grenoble et de président des tribunaux judiciaires de Limoges et de Tarbes, postes susceptibles de devenir vacants.",
      );
      expect(text[5]).toBe(
        'Il appartient aux personnes souhaitant se porter candidates à ces fonctions de le faire avant le :',
      );
    });

    it.each([
      {
        expected:
          "à la fonction de président du tribunal judiciaire de Tarbes, le Conseil se réserve la possibilité, pour l'examen de ce mouvement,",
        guidelinesAdaptations: [TARBES],
      },
      {
        expected:
          "à la fonction de président des tribunaux judiciaires de Limoges et de Tarbes, le Conseil se réserve la possibilité, pour l'examen de ces mouvements,",
        guidelinesAdaptations: [LIMOGES, TARBES],
      },
      {
        expected:
          "aux fonctions de premier président de la cour d'appel de Grenoble et de président du tribunal judiciaire de Tarbes, le Conseil se réserve la possibilité, pour l'examen de ces mouvements,",
        guidelinesAdaptations: [GRENOBLE, TARBES],
      },
    ])(
      'limits the adaptation of the guidelines to the juridictions it concerns: $guidelinesAdaptations.length',
      ({ expected, guidelinesAdaptations }) => {
        const $ = load(
          callForApplicationsDocumentHtml({
            ...GENERAL,
            guidelinesAdaptations,
            targetJuridictions: [GRENOBLE, LIMOGES, TARBES],
            type: 'SPECIFIC',
          }),
        );

        expect($('.content > p').eq(4).find('strong').text().replace(/\s+/g, ' ')).toContain(
          `Au regard du nombre limité de candidatures ${expected}`,
        );
      },
    );

    it('says nothing of the guidelines without an adaptation', () => {
      expect(textOf({ targetJuridictions: [TARBES] }).join(' ')).not.toContain('lignes directrices');
    });
  });

  describe('of a call of the Cour de cassation', () => {
    const post = (
      position: CourDeCassationPosition,
      props: Partial<Omit<TargetPosition, 'id' | 'position'>> = {},
    ) => ({
      adaptsGuidelines: false,
      chamber: null,
      position,
      precision: null,
      profiled: false,
      profiledPostId: null,
      ...props,
    });
    const textOf = (targetPositions: ReturnType<typeof post>[]) => {
      const $ = load(callForApplicationsDocumentHtml({ ...GENERAL, targetPositions, type: 'CCASS' }));
      return $('.content > p')
        .map((_, paragraph) => $(paragraph).text().replace(/\s+/g, ' ').trim())
        .get();
    };

    it('speaks of one post that may become vacant', () => {
      expect(textOf([post('COUNSELLOR')]).slice(2)).toEqual([
        'Objet : Appel à candidatures pour le poste relevant du pouvoir de proposition du Conseil supérieur de la magistrature - conseiller à la Cour de cassation',
        "La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit prochainement établir une proposition de nomination à la fonction de conseiller à la Cour de cassation, poste susceptible de devenir vacant.",
        'Il appartient aux personnes souhaitant se porter candidates à cette fonction de le faire avant le :',
        expect.stringContaining('portail magistrature'),
      ]);
    });

    it('speaks of several posts with the grades of the auditors', () => {
      const text = textOf([post('AUDITOR_SECOND_GRADE'), post('AUDITOR_FIRST_GRADE')]);

      expect(text[2]).toContain('pour les postes relevant');
      expect(text[3]).toContain(
        "des propositions de nomination aux fonctions d'auditeur (G1 et G2) à la Cour de cassation, postes susceptibles de devenir vacants.",
      );
      expect(text[4]).toContain('à ces fonctions de le faire');
    });

    it('names the chamber of each chamber president', () => {
      const text = textOf([
        post('CHAMBER_PRESIDENT', { chamber: 'FIRST_CIVIL' }),
        post('CHAMBER_PRESIDENT', { chamber: 'CRIMINAL' }),
      ]);

      expect(text[3]).toContain(
        'aux fonctions de président de la première chambre civile et de président de la chambre criminelle à la Cour de cassation',
      );
    });

    it('details a profiled post without saying it may become vacant', () => {
      const text = textOf([
        post('REFERENDARY_COUNSELLOR', { precision: 'affecté au secrétariat général', profiled: true }),
      ]);

      expect(text[2]).toMatch(
        /conseiller référendaire - affecté au secrétariat général à la Cour de cassation$/,
      );
      expect(text[3]).toMatch(
        /à la fonction de conseiller référendaire - affecté au secrétariat général à la Cour de cassation\.$/,
      );
    });

    it('says no post may become vacant once one of them is profiled', () => {
      const text = textOf([
        post('COUNSELLOR'),
        post('COUNSELLOR', { precision: 'chargé de mission', profiled: true }),
      ]);

      expect(text[3]).toMatch(
        /aux fonctions de conseiller et de conseiller - chargé de mission à la Cour de cassation\.$/,
      );
    });

    it('adapts the guidelines for both grades of auditor as two movements', () => {
      const text = textOf([
        post('COUNSELLOR'),
        post('AUDITOR_SECOND_GRADE', { adaptsGuidelines: true }),
        post('AUDITOR_FIRST_GRADE', { adaptsGuidelines: true }),
      ]);

      expect(text[4]).toBe(
        "Au regard du nombre limité de candidatures aux fonctions d'auditeur (G1 et G2) à la Cour de cassation, le Conseil se réserve la possibilité, pour l'examen de ces mouvements, d'adapter ses lignes directrices de gestion, notamment celle tenant à la durée d'affectation dans le poste actuel.",
      );
    });

    it('adapts the guidelines for a single post with its precision', () => {
      const text = textOf([
        post('COUNSELLOR', { adaptsGuidelines: true, precision: 'chargé de mission', profiled: true }),
        post('REFERENDARY_COUNSELLOR'),
      ]);

      expect(text[4]).toMatch(
        /^Au regard du nombre limité de candidatures à la fonction de conseiller - chargé de mission à la Cour de cassation, .* pour l'examen de ce mouvement,/,
      );
    });

    it('leaves the guidelines alone without a post to adapt them for', () => {
      expect(textOf([post('COUNSELLOR')]).join()).not.toContain('lignes directrices');
    });
  });

  it('shows the text rewritten by hand in place of the generated one', () => {
    const $ = load(callForApplicationsDocumentHtml({ ...GENERAL, edited: '<p>Texte réécrit</p>' }));

    expect($('.content').html()).toBe('<p>Texte réécrit</p>');
  });
});
