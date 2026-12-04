import { load } from 'cheerio';

import { DateOnly } from '../../../../utils/date-only';

import { callForApplicationsDocumentHtml } from './call-for-applications-document.html';

const GENERAL = {
  date: new DateOnly(2026, 12, 3),
  deadline: new DateOnly(2027, 1, 15),
  edited: null,
  heading: 'Appel à candidatures général',
  president: { firstName: 'Claire', gender: 'FEMALE', lastName: 'Dupont' },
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

  it('keeps the minimal text for the other types until their own template', () => {
    const $ = load(callForApplicationsDocumentHtml({ ...GENERAL, type: 'SPECIFIC' }));

    expect($('.content > h1').text()).toBe('Appel à candidatures général');
    expect($('.content').text()).not.toContain('Paris, le');
  });

  it('shows the text rewritten by hand in place of the generated one', () => {
    const $ = load(callForApplicationsDocumentHtml({ ...GENERAL, edited: '<p>Texte réécrit</p>' }));

    expect($('.content').html()).toBe('<p>Texte réécrit</p>');
  });
});
