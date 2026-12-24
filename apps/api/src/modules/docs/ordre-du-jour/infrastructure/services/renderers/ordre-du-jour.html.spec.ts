import { load } from 'cheerio';

import { DateOnly } from '../../../../../../utils/date-only';
import { GenderEnum } from '../../../../../shared/gender.enum';

import { ordreDuJourBlocks, OrdreDuJourRenderContext, ordreDuJourTemplate } from './ordre-du-jour.html';

describe('ordreDuJourTemplate', () => {
  const baseContext = {
    chairman: {
      firstName: `barbara`,
      lastName: 'mcclintock',
      gender: GenderEnum.FEMALE,
      title: 'PRESIDENT_SIEGE',
    },
    date: new DateOnly(2026, 7, 1),
    sessionMeetingDate: new DateOnly(2026, 7, 1),
    formation: 'SIEGE',
    nominationFiles: [
      {
        id: 1n,
        nominationFileId: 'nf-1',
        number: 1,
        name: `MME Émilie du CHÂTELET`,
        currentGrade: 'G3',
        currentPosition: "présidente à la cour d'appel de Lyon",
        targetedPosition: "présidente à la cour d'appel de Grenoble",
        targetedGrade: 'G3',
        reporters: ['MME Rosalind FRANKLIN'],
      },
    ],
    userDefinedBlocks: { files: new Map() },
  } satisfies OrdreDuJourRenderContext;

  it('should render', () => {
    const content = ordreDuJourTemplate.render(baseContext);

    const $ = load(content);
    expect($('main').html()).toMatchSnapshot();
  });

  it('reads a name written in HTML as text', () => {
    const name = '<img src=x onerror=alert(1)>';
    const $ = load(
      ordreDuJourTemplate.render({
        ...baseContext,
        nominationFiles: [{ ...baseContext.nominationFiles[0]!, name }],
      }),
    );

    expect($('main img')).toHaveLength(0);
    expect($('[data-file="1"] strong').text()).toBe(name);
  });

  // Zone independence is proven where the formatter lives, in helpers.spec: here we only check
  // that the rendering context carries the day it was given, rather than an instant
  it('dates the ordre du jour on the day it was set', () => {
    const $ = load(ordreDuJourTemplate.render(baseContext));

    expect($('.date').text()).toBe('Séance du 1er juillet 2026');
    expect($('.redaction-place').text()).toBe('Fait à Paris, le 1er juillet 2026');
  });

  it('should render as blocks', () => {
    const blocks = Array.from(ordreDuJourBlocks(baseContext));
    expect(blocks).toMatchInlineSnapshot(`
      [
        {
          "edited": false,
          "editedAt": null,
          "editedBy": null,
          "generatedHtml": "<strong>MME Émilie du CHÂTELET</strong>, actuellement présidente à la cour d&#39;appel de Lyon (G3), au poste de présidente à la cour d&#39;appel de Grenoble (G3), au rapport de MME Rosalind FRANKLIN.",
          "html": "<strong>MME Émilie du CHÂTELET</strong>, actuellement présidente à la cour d&#39;appel de Lyon (G3), au poste de présidente à la cour d&#39;appel de Grenoble (G3), au rapport de MME Rosalind FRANKLIN.",
          "id": 1n,
          "kind": "file",
          "nominationFileId": "nf-1",
          "outdated": false,
          "reporters": [
            "MME Rosalind FRANKLIN",
          ],
          "weight": 1,
        },
      ]
    `);
  });

  it('should render generatedHtml when the html is edited and outdated', () => {
    const blocks = Array.from(
      ordreDuJourBlocks({
        ...baseContext,

        userDefinedBlocks: {
          files: new Map([
            [
              1n,
              {
                html: `<span>custom html</span>`,
                isOutdated: true,
                editedAt: new Date('2026-03-12T10:00:00.000Z'),
                editedBy: null,
              },
            ],
          ]),
        },
      }),
    );

    expect(blocks).toMatchInlineSnapshot(`
      [
        {
          "edited": true,
          "editedAt": 2026-03-12T10:00:00.000Z,
          "editedBy": null,
          "generatedHtml": "<strong>MME Émilie du CHÂTELET</strong>, actuellement présidente à la cour d&#39;appel de Lyon (G3), au poste de présidente à la cour d&#39;appel de Grenoble (G3), au rapport de MME Rosalind FRANKLIN.",
          "html": "<span>custom html</span>",
          "id": 1n,
          "kind": "file",
          "nominationFileId": "nf-1",
          "outdated": true,
          "reporters": [
            "MME Rosalind FRANKLIN",
          ],
          "weight": 1,
        },
      ]
    `);
  });

  it('should not credit the reader for a block reading as the ordre du jour proposes', () => {
    const [proposed] = Array.from(ordreDuJourBlocks(baseContext));

    const blocks = Array.from(
      ordreDuJourBlocks({
        ...baseContext,
        userDefinedBlocks: {
          files: new Map([
            [
              1n,
              {
                // the editor gives the text back wrapped and spaced its own way
                html: `<p>${proposed!.html}</p>`,
                isOutdated: false,
                editedAt: new Date('2026-03-12T10:00:00.000Z'),
                editedBy: null,
              },
            ],
          ]),
        },
      }),
    );

    expect(blocks[0]).toMatchObject({ edited: false, editedAt: null });
  });
});
