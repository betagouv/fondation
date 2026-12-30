import * as assert from 'node:assert';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { faker } from '@faker-js/faker';

import {
  lodamToPropositions,
  lodamXlsxToPropositions,
  RawLodamLine,
} from './lodam-xlsx-to-nomination-session';

describe('lodamXlsxToNominationSession', () => {
  describe('XLSX Lodam', () => {
    const PATH = path.join(__dirname, '../../../../../test/assets/lodam/lodam_transparence.xlsx');

    it('should parse a LODAM xlsx file correctly', async () => {
      const file = await fs.readFile(PATH);
      const result = await lodamXlsxToPropositions({ file });

      expect(result.success).toBe(true);
      assert.ok(result.success);

      expect(result.propositions).toMatchInlineSnapshot(`
        [
          {
            "biography": "- S RODEZ (2ème grade),Dt 08/07/2003. VPR NICE (1er grade),  17/12/2010 (Ins.03/01/2011). - PR MONTLUCON 06/08/2013 (Ins.06/09/2013). - SGSG RIOM 28/10/2016 (Ins.28/10/2016). - PR NARBONNE 14/08/2020 (Ins.01/09/2020).",
            "birthDate": DateOnly {
              "value": 1968-04-09T00:00:00.000Z,
            },
            "careerInformation": null,
            "currentPoste": "Procureur de la République TJ  NARBONNE",
            "grade": "G1",
            "lastPosteDate": DateOnly {
              "value": 2020-09-01T00:00:00.000Z,
            },
            "lastRankingDate": DateOnly {
              "value": 2010-12-17T00:00:00.000Z,
            },
            "name": "ROSELIN PIORIER",
            "observantsAnnonces": [],
            "propositionNumber": 1,
            "rank": "(10 sur une liste de 12)",
            "rapporteurs": [
              "DURAND Côme",
            ],
            "targetedGrade": "HH",
            "targetedPoste": "Procureur de la République TJ  GRASSE",
          },
          {
            "biography": "SM 10 mois. - DESS politiq et gestion de la sécurité. -Chev ONM, 15/11/2018.-  Auditric Just 28 janvier 1999, PF 1er février 1999. - S Chartres, (2ème grade), 31 juillet 2001, (Installat. 31 août 2001). -  MACJ (2ème grade),  à/c 01/09/2004, Dt 13/08/2004. -  VPRP SAINT DENIS DE LA REUNION (1er grade),  27/08/2008 (Ins.01/09/2008).. - PR GAP 21/06/2013 (Ins.02/09/2013). - PR BEZIERS 17/07/2019 (Ins.02/09/2019).",
            "birthDate": DateOnly {
              "value": 1972-05-20T00:00:00.000Z,
            },
            "careerInformation": null,
            "currentPoste": "Procureur de la République TJ  BEZIERS",
            "grade": "G1",
            "lastPosteDate": DateOnly {
              "value": 2019-09-02T00:00:00.000Z,
            },
            "lastRankingDate": DateOnly {
              "value": 2008-08-27T00:00:00.000Z,
            },
            "name": "AZELINE NOEL",
            "observantsAnnonces": [
              "LAZARE JACQUET",
            ],
            "propositionNumber": 2,
            "rank": "(7 sur une liste de 14)",
            "rapporteurs": [
              "ANDOCHE Charles",
              "DURAND Côme",
            ],
            "targetedGrade": "HH",
            "targetedPoste": "Procureur de la République TJ  TOULON",
          },
        ]
      `);
    });

    it('should return an empty result when provided anything other than XLSX', async () => {
      const result = await lodamXlsxToPropositions({
        // JPEG image
        file: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      });

      expect(result).toEqual({ success: true, propositions: [] });
    });
  });

  describe('LODAM structure', () => {
    let index = 1;
    const lodamLine = (props: Partial<RawLodamLine>): RawLodamLine => ({
      biography: undefined,
      birthDate: undefined,
      careerInformation: undefined,
      currentPoste: undefined,
      lastPosteDate: undefined,
      lastRankingDate: undefined,
      name: faker.person.fullName().toUpperCase() + '\n(1 sur une liste 12)',
      observantsAnnonces: undefined,
      propositionNumber: (index++).toString(10),
      rapporteurs: undefined,
      targetedPoste: 'TJ RENNES - II',
      _eqav: 'E',
      ...props,
    });

    beforeEach(() => {
      index = 1;
    });

    it('should fail when the proposition number is not a number', async () => {
      const result = await lodamToPropositions(
        [lodamLine({ propositionNumber: 'not a number' })],
        new Date('2025-12-05T00:00:00Z'),
      );

      expect(result).toEqual({
        success: false,
        errors: [
          {
            lineNumber: 1,
            messages: ['Le numéro de proposition est inexploitable: "not a number"'],
          },
        ],
      });
    });

    it('should fail when a propositionNumber appears more than once', async () => {
      const result = await lodamToPropositions(
        [
          lodamLine({ name: 'ARENDT HANNAH', propositionNumber: '1' }),
          lodamLine({ name: 'GRAMSCI ANTONIO', propositionNumber: '2' }),
          lodamLine({ name: 'BOURDIEU PIERRE', propositionNumber: '1' }),
        ],
        new Date('2025-12-05T00:00:00Z'),
      );

      expect(result).toEqual({
        success: false,
        errors: expect.arrayContaining([
          {
            messages: expect.arrayContaining(['l.3 un dossier n°1 est déjà défini l.1']),
            propositionNumber: 1,
          },
        ]),
      });
    });

    it('should fail when the name is empty', async () => {
      const result = await lodamToPropositions([lodamLine({ name: '' })], new Date('2025-12-05T00:00:00Z'));

      expect(result).toEqual({
        success: false,
        errors: [
          {
            messages: expect.arrayContaining(['Magistrat est vide']),
            propositionNumber: 1,
          },
        ],
      });
    });

    it('should fail when the targeted poste is empty', async () => {
      const result = await lodamToPropositions(
        [lodamLine({ targetedPoste: '' })],
        new Date('2025-12-05T00:00:00Z'),
      );

      expect(result).toEqual({
        success: false,
        errors: [
          {
            messages: expect.arrayContaining(['Le poste cible est vide']),
            propositionNumber: 1,
          },
        ],
      });
    });

    it('should allow en empty rapporteurs placeholder', async () => {
      const result = await lodamToPropositions(
        [
          lodamLine({
            rapporteurs: 'SANS AFFECTATION',
            targetedPoste: 'TJ RENNES - II',
          }),
        ],
        new Date('2025-12-05T00:00:00Z'),
      );

      expect(result).toMatchObject({ success: true });
    });

    it('should parse a list of announced observants', async () => {
      const result = await lodamToPropositions(
        [
          lodamLine({
            observantsAnnonces: 'BOURDIEU Pierre  \n  GRAMSCI Antonio  ',
          }),
        ],
        new Date('2025-12-05T00:00:00Z'),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.observantsAnnonces).toEqual(['BOURDIEU Pierre', 'GRAMSCI Antonio']);
    });

    it('should parse a list of rapporteurs', async () => {
      const result = await lodamToPropositions(
        [
          lodamLine({
            rapporteurs: 'BOURDIEU Pierre  \n  GRAMSCI Antonio  ',
          }),
        ],
        new Date('2025-12-05T00:00:00Z'),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.rapporteurs).toEqual(['BOURDIEU Pierre', 'GRAMSCI Antonio']);
    });

    it('should parse the birth date from dd/mm/yyyy', async () => {
      const result = await lodamToPropositions(
        [lodamLine({ birthDate: '01/08/1930' })],
        new Date('2025-12-05T00:00:00Z'),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.birthDate?.toDate()).toEqual(new Date('1930-08-01T00:00:00Z'));
    });

    it("should fail when the date can't be parsed", async () => {
      const result = await lodamToPropositions(
        [lodamLine({ birthDate: 'unknown' })],
        new Date('2025-12-05T00:00:00Z'),
      );

      expect(result).toEqual({
        success: false,
        errors: [
          {
            messages: ['La date de naissance est inexploitable: "unknown"'],
            propositionNumber: 1,
          },
        ],
      });
    });

    it('should parse the last poste date from dd/mm/yyyy', async () => {
      const result = await lodamToPropositions(
        [lodamLine({ lastPosteDate: '01/01/2020' })],
        new Date('2025-12-05T00:00:00Z'),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.lastPosteDate?.toDate()).toEqual(new Date('2020-01-01T00:00:00Z'));
    });

    it('should parse the last ranking date from dd/mm/yyyy', async () => {
      const result = await lodamToPropositions(
        [lodamLine({ lastRankingDate: '01/01/2019' })],
        new Date('2025-12-05T00:00:00Z'),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.lastRankingDate?.toDate()).toEqual(new Date('2019-01-01T00:00:00Z'));
    });

    it('should parse the grade from the name', async () => {
      const result = await lodamToPropositions(
        [lodamLine({ targetedPoste: 'TJ RENNES - HH' })],
        new Date('2025-12-05T00:00:00Z'),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.grade).toEqual('HH');
    });

    it('should parse the targeted poste and the grade when the title contains a dash', async () => {
      const result = await lodamToPropositions(
        [
          lodamLine({
            targetedPoste:
              'Vice-président chargé des fonctions de juge des libertés et de la détention TJ  AUCH - I',
          }),
        ],
        new Date('2025-12-05T00:00:00Z'),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.grade).toEqual('I');
      expect(result.propositions[0]?.targetedPoste).toEqual(
        'Vice-président chargé des fonctions de juge des libertés et de la détention TJ  AUCH',
      );
    });

    it('should parse the current and target according to advancement column', async () => {
      const result = await lodamToPropositions(
        [
          lodamLine({
            _eqav: 'A',
            targetedPoste: 'TJ DE RENNES - G3',
          }),
        ],
        new Date('2025-12-05T00:00:00Z'),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.grade).toEqual('G2');
      expect(result.propositions[0]?.targetedGrade).toEqual('G3');
    });

    it('should parse the current and target according to advancement column and the old system', async () => {
      const result = await lodamToPropositions(
        [
          lodamLine({
            _eqav: 'A',
            targetedPoste: 'TJ DE RENNES - HH',
          }),
        ],
        new Date(Date.UTC(2025, 10, 23)),
      );

      assert.ok(result.success);
      expect(result.propositions[0]?.grade).toEqual('I');
      expect(result.propositions[0]?.targetedGrade).toEqual('HH');
    });

    it('should fail when the grade is unknown', async () => {
      const result = await lodamToPropositions(
        [lodamLine({ targetedPoste: 'TJ RENNES - ZZ' })],
        new Date('2025-12-05T00:00:00Z'),
      );

      expect(result).toEqual({
        success: false,
        errors: [{ messages: ['Grade inconnu: "ZZ"'], propositionNumber: 1 }],
      });
    });
  });
});
