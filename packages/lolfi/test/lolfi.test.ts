import assert from 'node:assert/strict';

import { faker } from '@faker-js/faker';
import { describe, expect, it } from 'vitest';

import { generateLolfiFiles } from '../src/generate-lolfi-files';
import { type LolfiPosition } from '../src/types';

describe('lolfi', () => {
  it('should create LOLFI files', async () => {
    faker.seed(987123123);
    const files = generateLolfiFiles(
      {
        sessions: [
          {
            candidates: [
              {
                firstName: 'ETIENNE',
                lastName: 'TREVOUX',
                position: {
                  function: {
                    formation: 'PARQUET',
                    id: 'PR',
                    label: 'Procureur de la République',
                    labelOneMale: 'procureur de la République',
                  },
                  grade: 'G3',
                  jurisdiction: { id: 'CA  LYON' },
                },
                targetPosition: {
                  function: {
                    formation: 'PARQUET',
                    id: 'PR',
                    label: 'Procureur de la République',
                    labelOneMale: 'procureur de la République',
                  },
                  grade: 'G3',
                  jurisdiction: { id: 'CA  GRENOBLE' },
                  profile: 'profil assise',
                  profileId: null,
                },
              },
            ],
            createdAt: '22/04/2026',
            name: 'Transparence annuelle',
          },
        ],
      },
      faker,
    );

    for await (const file of files) {
      expect(file).toMatchSnapshot();
    }
  });

  it('should write the referential and the magistrate details it is given', async () => {
    const prosecutor = {
      formation: 'PARQUET',
      id: 'SUB',
      label: 'Substitut du procureur',
      labelOneFemale: 'substitute du procureur',
      labelOneMale: 'substitut du procureur',
    } as const;
    const files = new Map<string, string>();

    for await (const file of generateLolfiFiles(
      {
        administrativePositions: [{ id: 'EX1', label: 'Exclusion tempo. <à 15 jours', rate: 0 }],
        jurisdictions: [
          { id: 'CA  AIX EN PROVENCE', label: "Cour d'appel d'Aix-en-Provence" },
          { id: 'CA  BASTIA', label: "Cour d'appel de Bastia" },
        ],
        sessions: [
          {
            candidates: [
              {
                birthDate: '14/03/1985',
                careerHistory: 'Auditrice de justice, 01/09/2010. - Substitute du procureur, 01/09/2012.',
                civilite: 'MME',
                firstName: 'AMINATA',
                gradeDate: '01/12/2025',
                installationDate: '02/09/2019',
                lastName: 'DIALLO',
                nominationDate: '15/07/2019',
                phone: '06 39 98 12 34',
                position: {
                  function: prosecutor,
                  grade: 'G2',
                  jurisdiction: {
                    arrondissement: 'TJ  GRASSE',
                    city: 'Cannes',
                    id: 'TPR CANNES',
                    label: 'Tribunal de proximité de Cannes',
                    postalCode: '06400',
                    ressort: 'CA  AIX EN PROVENCE',
                  },
                },
                targetPosition: {
                  function: prosecutor,
                  grade: 'G2',
                  jurisdiction: {
                    id: 'TJ  AJACCIO',
                    label: "Tribunal judiciaire d'Ajaccio",
                    ressort: 'CA  BASTIA',
                  },
                },
              },
            ],
            createdAt: '22/04/2026',
          },
        ],
      },
      faker,
    )) {
      files.set(file.filename, file.buffer);
    }

    assert.match(files.get('POSADS.xml')!, /<libelle>Exclusion tempo\. &lt;à 15 jours<\/libelle>/);

    const magistrats = files.get('MAGISTRATS.xml');
    assert.match(magistrats!, /<civilite>MME<\/civilite>/);
    assert.match(magistrats!, /<date_naiss>14\/03\/1985<\/date_naiss>/);
    assert.match(magistrats!, /<date_grade>01\/12\/2025<\/date_grade>/);
    assert.match(magistrats!, /<date_nomination>15\/07\/2019<\/date_nomination>/);
    assert.match(magistrats!, /<date_installation>02\/09\/2019<\/date_installation>/);
    assert.match(magistrats!, /<historique>Auditrice de justice, 01\/09\/2010\. - Substitute/);

    assert.match(files.get('CANDIDATS.xml')!, /<tel_perso>06 39 98 12 34<\/tel_perso>/);

    const jurisdictions = files.get('JURIDICTIONS.xml');
    assert.match(jurisdictions!, /<codejur>TPR CANNES<\/codejur>[\s\S]*?<ville>Cannes<\/ville>/);
    assert.match(
      jurisdictions!,
      /<codejur>CA {2}BASTIA<\/codejur>[\s\S]*?<libelle>Cour d'appel de Bastia<\/libelle>/,
    );
    assert.match(
      jurisdictions!,
      /<arrondissement>TJ {2}GRASSE<\/arrondissement>\n<codejur>TPR CANNES<\/codejur>\n<codepos>06400<\/codepos>[\s\S]*?<ressort>CA {2}AIX EN PROVENCE<\/ressort>/,
    );
    assert.doesNotMatch(jurisdictions!, /CA {2}(CANNES|AJACCIO)/);
  });

  it('should write apart the posts of a function in a jurisdiction that differ by grade, profile or seat', async () => {
    const judge = { formation: 'SIEGE', id: 'J', label: 'Juge' } as const;
    const lyon = { id: 'TJ  LYON' };
    const candidate = (targetPosition: Omit<LolfiPosition, 'function' | 'jurisdiction'>) => ({
      firstName: 'AMINATA',
      lastName: 'DIALLO',
      position: { function: judge, grade: 'G1', jurisdiction: { id: 'TJ  LILLE' } } as const,
      targetPosition: { ...targetPosition, function: judge, jurisdiction: lyon },
    });
    let positions = '';

    for await (const file of generateLolfiFiles(
      {
        sessions: [
          {
            candidates: [
              candidate({ grade: 'G1' }),
              candidate({ grade: 'G1' }),
              candidate({ grade: 'G2' }),
              candidate({ grade: 'G1', profile: 'Profil civil' }),
              candidate({ grade: 'G1', seat: 2 }),
            ],
            createdAt: '22/04/2026',
          },
        ],
      },
      faker,
    )) {
      if (file.filename === 'POSTES_2.xml') positions = file.buffer;
    }

    assert.strictEqual(positions.match(/<codejur>TJ {2}LYON<\/codejur>/g)?.length, 4);
    assert.match(positions, /<profil>Profil civil<\/profil>/);
  });

  it('should keep a ressort declared after the jurisdictions it covers', async () => {
    let jurisdictions = '';
    for await (const file of generateLolfiFiles(
      {
        jurisdictions: [
          {
            id: 'TPR DZAOUDZI',
            jurisdictionType: 'TPR',
            label: 'Tribunal de proximité de Dzaoudzi',
            ressort: 'TSA MAMOUDZOU',
          },
          {
            id: 'TSA MAMOUDZOU',
            jurisdictionType: 'TSA',
            label: "Tribunal supérieur d'appel de Mamoudzou",
            ressort: 'TSA MAMOUDZOU',
          },
        ],
        sessions: [],
      },
      faker,
    )) {
      if (file.filename === 'JURIDICTIONS.xml') jurisdictions = file.buffer;
    }

    assert.match(
      jurisdictions,
      /<codejur>TSA MAMOUDZOU<\/codejur>[\s\S]*?<libelle>Tribunal supérieur d'appel de Mamoudzou</,
    );
    assert.doesNotMatch(jurisdictions, /<codejur>CA<\/codejur>/);
  });

  it('should give its label to a court of appeal that comes after a court of its ressort', async () => {
    const president = { formation: 'SIEGE', id: 'P', label: 'Président' } as const;
    const candidate = (jurisdiction: { id: string; label: string }) => ({
      firstName: 'AMINATA',
      lastName: 'DIALLO',
      position: { function: president, grade: 'G1', jurisdiction } as const,
      targetPosition: { function: president, grade: 'G1', jurisdiction } as const,
    });
    let jurisdictions = '';

    for await (const file of generateLolfiFiles(
      {
        sessions: [
          {
            candidates: [
              candidate({ id: 'TJ  LYON', label: 'Tribunal judiciaire de Lyon' }),
              candidate({ id: 'CA  LYON', label: "Cour d'appel de Lyon" }),
            ],
            createdAt: '22/04/2026',
          },
        ],
      },
      faker,
    )) {
      if (file.filename === 'JURIDICTIONS.xml') jurisdictions = file.buffer;
    }

    assert.match(jurisdictions, /<codejur>CA {2}LYON<\/codejur>[\s\S]*?<libelle>Cour d'appel de Lyon</);
  });

  it('should attach a jurisdiction without ressort to the court of appeal of its city', async () => {
    let jurisdictions = '';
    for await (const file of generateLolfiFiles(
      { jurisdictions: [{ id: 'TPR CANNES', label: 'Tribunal de proximité de Cannes' }], sessions: [] },
      faker,
    )) {
      if (file.filename === 'JURIDICTIONS.xml') jurisdictions = file.buffer;
    }

    assert.match(jurisdictions, /<codejur>TPR CANNES<\/codejur>[\s\S]*?<ressort>CA {2}CANNES<\/ressort>/);
    assert.doesNotMatch(jurisdictions, /<codejur>CA<\/codejur>/);
  });

  it('should leave out of DESIDERATA.xml only the wish of a candidate without one', async () => {
    const position = { jurisdiction: { id: 'TJ  LYON' } };
    const candidate = { firstName: 'AMINATA', lastName: 'DIALLO', position, targetPosition: position };
    const files = new Map<string, string>();

    for await (const file of generateLolfiFiles(
      {
        sessions: [
          {
            candidates: [
              { ...candidate, desiderataId: null, id: 1 },
              { ...candidate, desiderataId: 42, id: 2 },
            ],
            createdAt: '22/04/2026',
          },
        ],
      },
      faker,
    )) {
      files.set(file.filename, file.buffer);
    }

    const wishes = files.get('DESIDERATA.xml');
    assert.match(wishes!, /<num_candidat>2<\/num_candidat>\n<num_desiderata>42<\/num_desiderata>/);
    assert.doesNotMatch(wishes!, /<num_candidat>1<\/num_candidat>/);
    assert.match(files.get('CANDIDATS.xml')!, /<num_candidat>1<\/num_candidat>/);
  });
});
