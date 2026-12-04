import { load } from 'cheerio';

import { DateOnly } from '../../../../utils/date-only';

import { callForApplicationsDocumentHtml } from './call-for-applications-document.html';

const GENERAL = {
  date: new DateOnly(2026, 12, 3),
  deadline: new DateOnly(2027, 1, 15),
  edited: null,
  guidelinesAdaptations: [],
  heading: 'Appel à candidatures général',
  president: { firstName: 'Claire', gender: 'FEMALE', lastName: 'Dupont' },
  targetCourts: [],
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

    it('sends it from the president to the offices of the template in their order', () => {
      expect(linesOf(blocks.eq(1).html())).toEqual([
        "La présidente de la formation compétente à l'égard des magistrats du siège,",
        'à',
        'Monsieur le procureur général près la Cour de cassation',
        "Monsieur le chef de l'inspection générale de la justice",
        "Mesdames et Messieurs les premiers présidents des cours d'appel",
        'Mesdames et Messieurs les procureurs généraux près lesdites cours (Métropole et outre-mer)',
        "Monsieur le président du tribunal supérieur d'appel",
        'Monsieur le directeur des services judiciaires',
        "Madame la directrice de l'École nationale de la magistrature",
        "Madame la directrice de l'École nationale des greffes",
      ]);
    });

    it('names the positions of the call in its object', () => {
      expect(blocks.eq(2).find('strong').last().text()).toBe(
        "premier président de cour d'appel et président de tribunal judiciaire",
      );
    });

    it('prints the deadline at midnight and the signature of the president', () => {
      expect(linesOf($('.content > h2').html())).toEqual(['15 janvier 2027', 'Minuit']);
      expect($('.content > h3').text()).toMatch(/^Mme\sClaire\sDUPONT$/);
    });

    it('speaks of the president while no one holds the title', () => {
      const vacant = load(callForApplicationsDocumentHtml({ ...GENERAL, president: null }));

      expect(vacant('.content > p').eq(1).text()).toMatch(/^\s*Le président de la formation/);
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
    type Court = typeof TARBES;
    const textOf = (call: { guidelinesAdaptations?: Court[]; targetCourts: Court[] }) => {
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

      expect(textOf({ targetCourts: [TARBES] }).slice(0, 2)).toEqual(general);
    });

    it('speaks of one post in one court', () => {
      expect(textOf({ targetCourts: [TARBES] }).slice(2)).toEqual([
        'Objet : Appel à candidatures pour le poste relevant du pouvoir de proposition du Conseil supérieur de la magistrature - président du tribunal judiciaire de Tarbes',
        "La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit prochainement établir une proposition de nomination à la fonction de président du tribunal judiciaire de Tarbes, poste susceptible de devenir vacant.",
        "Aucune inscription préalable au tableau d'avancement du troisième grade n'est exigée pour candidater.",
        'Il appartient aux personnes souhaitant se porter candidates à cette fonction de le faire avant le :',
        expect.stringContaining('portail magistrature'),
      ]);
    });

    it('speaks of one post in several courts', () => {
      expect(textOf({ targetCourts: [LIMOGES, TARBES] })[3]).toBe(
        "La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit prochainement établir des propositions de nomination à la fonction de président des tribunaux judiciaires de Limoges et de Tarbes, postes susceptibles de devenir vacants.",
      );
    });

    it('speaks of several posts with the courts of each', () => {
      const text = textOf({ targetCourts: [GRENOBLE, LIMOGES, TARBES] });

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
      'limits the adaptation of the guidelines to the courts it concerns: $guidelinesAdaptations.length',
      ({ expected, guidelinesAdaptations }) => {
        const $ = load(
          callForApplicationsDocumentHtml({
            ...GENERAL,
            guidelinesAdaptations,
            targetCourts: [GRENOBLE, LIMOGES, TARBES],
            type: 'SPECIFIC',
          }),
        );

        expect($('.content > p').eq(4).find('strong').text().replace(/\s+/g, ' ')).toContain(
          `Au regard du nombre limité de candidatures ${expected}`,
        );
      },
    );

    it('says nothing of the guidelines without an adaptation', () => {
      expect(textOf({ targetCourts: [TARBES] }).join(' ')).not.toContain('lignes directrices');
    });
  });

  it('keeps the minimal text for a call of the Court of cassation until its own template', () => {
    const $ = load(callForApplicationsDocumentHtml({ ...GENERAL, type: 'CCASS' }));

    expect($('.content > h1').text()).toBe('Appel à candidatures général');
    expect($('.content').text()).not.toContain('Paris, le');
  });

  it('shows the text rewritten by hand in place of the generated one', () => {
    const $ = load(callForApplicationsDocumentHtml({ ...GENERAL, edited: '<p>Texte réécrit</p>' }));

    expect($('.content').html()).toBe('<p>Texte réécrit</p>');
  });
});
