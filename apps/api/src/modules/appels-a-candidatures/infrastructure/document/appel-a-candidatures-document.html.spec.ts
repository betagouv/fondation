import { load } from 'cheerio';

import { DateOnly } from '../../../../utils/date-only';
import type { CourDeCassationFonction } from '../../../shared/cour-de-cassation-fonction.enum';
import type { TargetPoste } from '../../domain/target-poste';

import { appelACandidaturesDocumentHtml } from './appel-a-candidatures-document.html';

const GENERAL = {
  date: new DateOnly(2026, 12, 3),
  deadline: new DateOnly(2027, 1, 15),
  destinataires: [
    { fonction: 'PROCUREUR_GENERAL', gender: 'FEMALE' },
    { fonction: 'CHEF_INSPECTION_GENERALE', gender: 'FEMALE' },
    { fonction: 'PRESIDENT_TSA', gender: 'MALE' },
    { fonction: 'DIRECTEUR_SERVICES_JUDICIAIRES', gender: 'MALE' },
    { fonction: 'DIRECTEUR_ENM', gender: 'FEMALE' },
    { fonction: 'DIRECTEUR_ENG', gender: 'MALE' },
  ],
  edited: null,
  lignesDirectricesDeGestionAdaptations: [],
  presidentGender: 'FEMALE',
  signataire: {
    fonctionAuCsm: 'PRESIDENT_SIEGE',
    user: {
      firstName: 'Claire',
      gender: 'FEMALE',
      lastName: 'Dupont',
      titre: 'première présidente de la Cour de cassation',
    },
  },
  targetJuridictions: [],
  targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
  targetPostes: [],
  title: "Premier président de cour d'appel et président de tribunal judiciaire",
  type: 'GENERAL',
} as const;

function linesOf(paragraph: string | null): string[] {
  return (paragraph ?? '').split('<br>').map((line) => load(line).text().replace(/\s+/g, ' ').trim());
}

describe('appelACandidaturesDocumentHtml', () => {
  describe('of a general appel', () => {
    const $ = load(appelACandidaturesDocumentHtml(GENERAL));
    const blocks = $('.content').children();

    it('dates the document on the day chosen at its generation', () => {
      expect(blocks.first().text()).toBe('Paris, le 3 décembre 2026');
    });

    it('sends it from the president to the fonctions of the template in their order with their civility', () => {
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

    it('names the fonctions of the appel in its object', () => {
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
      const text = load(appelACandidaturesDocumentHtml({ ...GENERAL, targetJuridictionTypes }))('.content')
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
        appelACandidaturesDocumentHtml({
          ...GENERAL,
          signataire: { fonctionAuCsm: 'PRESIDENT_SIEGE', user: null },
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
          appelACandidaturesDocumentHtml({
            ...GENERAL,
            presidentGender,
            signataire: {
              fonctionAuCsm: 'PRESIDENT_SUPPLEANT_SIEGE',
              user: { ...GENERAL.signataire.user, titre },
            },
          }),
        );

        expect(linesOf(bySuppleant('.content > p').eq(1).html()).slice(0, sender.length)).toEqual(sender);
        expect(bySuppleant('.content > h3').text()).toMatch(/^Mme\sClaire\sDUPONT$/);
      },
    );
    it('sends it from the président suppléant picked even while no account holds the title', () => {
      const vacant = load(
        appelACandidaturesDocumentHtml({
          ...GENERAL,
          signataire: { fonctionAuCsm: 'PRESIDENT_SUPPLEANT_SIEGE', user: null },
        }),
      );

      expect(vacant('.content > p').eq(1).text()).toMatch(/^\s*Le président suppléant de la formation/);
      expect(vacant('.content > h3').text()).toBe('');
    });
  });

  describe('of a specific appel', () => {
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
    const textOf = (appel: {
      lignesDirectricesDeGestionAdaptations?: Juridiction[];
      targetJuridictions: Juridiction[];
    }) => {
      const $ = load(appelACandidaturesDocumentHtml({ ...GENERAL, ...appel, type: 'SPECIFIC' }));
      return $('.content > p')
        .map((_, paragraph) => $(paragraph).text().replace(/\s+/g, ' ').trim())
        .get();
    };

    it('opens like a general appel with the date and the fonctions', () => {
      const $ = load(appelACandidaturesDocumentHtml(GENERAL));
      const general = $('.content > p')
        .slice(0, 2)
        .map((_, paragraph) => $(paragraph).text().replace(/\s+/g, ' ').trim())
        .get();

      expect(textOf({ targetJuridictions: [TARBES] }).slice(0, 2)).toEqual(general);
    });

    it('speaks of one poste in one juridiction', () => {
      expect(textOf({ targetJuridictions: [TARBES] }).slice(2)).toEqual([
        'Objet : Appel à candidatures pour le poste relevant du pouvoir de proposition du Conseil supérieur de la magistrature - président du tribunal judiciaire de Tarbes',
        "La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit prochainement établir une proposition de nomination à la fonction de président du tribunal judiciaire de Tarbes, poste susceptible de devenir vacant.",
        "Aucune inscription préalable au tableau d'avancement du troisième grade n'est exigée pour candidater.",
        'Il appartient aux personnes souhaitant se porter candidates à cette fonction de le faire avant le :',
        expect.stringContaining('portail magistrature'),
      ]);
    });

    it('speaks of one poste in several juridictions', () => {
      expect(textOf({ targetJuridictions: [LIMOGES, TARBES] })[3]).toBe(
        "La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit prochainement établir des propositions de nomination à la fonction de président des tribunaux judiciaires de Limoges et de Tarbes, postes susceptibles de devenir vacants.",
      );
    });

    it('speaks of several postes with the juridictions of each', () => {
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
        lignesDirectricesDeGestionAdaptations: [TARBES],
      },
      {
        expected:
          "à la fonction de président des tribunaux judiciaires de Limoges et de Tarbes, le Conseil se réserve la possibilité, pour l'examen de ces mouvements,",
        lignesDirectricesDeGestionAdaptations: [LIMOGES, TARBES],
      },
      {
        expected:
          "aux fonctions de premier président de la cour d'appel de Grenoble et de président du tribunal judiciaire de Tarbes, le Conseil se réserve la possibilité, pour l'examen de ces mouvements,",
        lignesDirectricesDeGestionAdaptations: [GRENOBLE, TARBES],
      },
    ])(
      'limits the adaptation of the lignes directrices de gestion to the juridictions it concerns: $lignesDirectricesDeGestionAdaptations.length',
      ({ expected, lignesDirectricesDeGestionAdaptations }) => {
        const $ = load(
          appelACandidaturesDocumentHtml({
            ...GENERAL,
            lignesDirectricesDeGestionAdaptations,
            targetJuridictions: [GRENOBLE, LIMOGES, TARBES],
            type: 'SPECIFIC',
          }),
        );

        expect($('.content > p').eq(4).find('strong').text().replace(/\s+/g, ' ')).toContain(
          `Au regard du nombre limité de candidatures ${expected}`,
        );
      },
    );

    it('says nothing of the lignes directrices de gestion without an adaptation', () => {
      expect(textOf({ targetJuridictions: [TARBES] }).join(' ')).not.toContain('lignes directrices');
    });
  });

  describe('of an appel of the Cour de cassation', () => {
    const poste = (
      fonction: CourDeCassationFonction,
      props: Partial<Omit<TargetPoste, 'fonction' | 'id'>> = {},
    ) => ({
      adaptsLignesDirectricesDeGestion: false,
      chambre: null,
      fonction,
      posteProfileId: null,
      precision: null,
      profiled: false,
      ...props,
    });
    const textOf = (targetPostes: ReturnType<typeof poste>[]) => {
      const $ = load(appelACandidaturesDocumentHtml({ ...GENERAL, targetPostes, type: 'CCASS' }));
      return $('.content > p')
        .map((_, paragraph) => $(paragraph).text().replace(/\s+/g, ' ').trim())
        .get();
    };

    it('speaks of one poste that may become vacant', () => {
      expect(textOf([poste('CONSEILLER')]).slice(2)).toEqual([
        'Objet : Appel à candidatures pour le poste relevant du pouvoir de proposition du Conseil supérieur de la magistrature - conseiller à la Cour de cassation',
        "La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit prochainement établir une proposition de nomination à la fonction de conseiller à la Cour de cassation, poste susceptible de devenir vacant.",
        'Il appartient aux personnes souhaitant se porter candidates à cette fonction de le faire avant le :',
        expect.stringContaining('portail magistrature'),
      ]);
    });

    it('speaks of several postes with the grades of the auditeurs', () => {
      const text = textOf([poste('AUDITEUR_SECOND_GRADE'), poste('AUDITEUR_PREMIER_GRADE')]);

      expect(text[2]).toContain('pour les postes relevant');
      expect(text[3]).toContain(
        "des propositions de nomination aux fonctions d'auditeur (G1 et G2) à la Cour de cassation, postes susceptibles de devenir vacants.",
      );
      expect(text[4]).toContain('à ces fonctions de le faire');
    });

    it('names the chambre of each président de chambre', () => {
      const text = textOf([
        poste('PRESIDENT_DE_CHAMBRE', { chambre: 'PREMIERE_CIVILE' }),
        poste('PRESIDENT_DE_CHAMBRE', { chambre: 'CRIMINELLE' }),
      ]);

      expect(text[3]).toContain(
        'aux fonctions de président de la première chambre civile et de président de la chambre criminelle à la Cour de cassation',
      );
    });

    it('details a profiled poste without saying it may become vacant', () => {
      const text = textOf([
        poste('CONSEILLER_REFERENDAIRE', { precision: 'affecté au secrétariat général', profiled: true }),
      ]);

      expect(text[2]).toMatch(
        /conseiller référendaire - affecté au secrétariat général à la Cour de cassation$/,
      );
      expect(text[3]).toMatch(
        /à la fonction de conseiller référendaire - affecté au secrétariat général à la Cour de cassation\.$/,
      );
    });

    it('says no poste may become vacant once one of them is profiled', () => {
      const text = textOf([
        poste('CONSEILLER'),
        poste('CONSEILLER', { precision: 'chargé de mission', profiled: true }),
      ]);

      expect(text[3]).toMatch(
        /aux fonctions de conseiller et de conseiller - chargé de mission à la Cour de cassation\.$/,
      );
    });

    it('adapts the lignes directrices de gestion for both grades of auditeur as two movements', () => {
      const text = textOf([
        poste('CONSEILLER'),
        poste('AUDITEUR_SECOND_GRADE', { adaptsLignesDirectricesDeGestion: true }),
        poste('AUDITEUR_PREMIER_GRADE', { adaptsLignesDirectricesDeGestion: true }),
      ]);

      expect(text[4]).toBe(
        "Au regard du nombre limité de candidatures aux fonctions d'auditeur (G1 et G2) à la Cour de cassation, le Conseil se réserve la possibilité, pour l'examen de ces mouvements, d'adapter ses lignes directrices de gestion, notamment celle tenant à la durée d'affectation dans le poste actuel.",
      );
    });

    it('adapts the lignes directrices de gestion for a single poste with its precision', () => {
      const text = textOf([
        poste('CONSEILLER', {
          adaptsLignesDirectricesDeGestion: true,
          precision: 'chargé de mission',
          profiled: true,
        }),
        poste('CONSEILLER_REFERENDAIRE'),
      ]);

      expect(text[4]).toMatch(
        /^Au regard du nombre limité de candidatures à la fonction de conseiller - chargé de mission à la Cour de cassation, .* pour l'examen de ce mouvement,/,
      );
    });

    it('leaves the lignes directrices de gestion alone without a poste to adapt them for', () => {
      expect(textOf([poste('CONSEILLER')]).join()).not.toContain('lignes directrices');
    });
  });

  it('shows the text rewritten by hand in place of the generated one', () => {
    const $ = load(appelACandidaturesDocumentHtml({ ...GENERAL, edited: '<p>Texte réécrit</p>' }));

    expect($('.content').html()).toBe('<p>Texte réécrit</p>');
  });
});
