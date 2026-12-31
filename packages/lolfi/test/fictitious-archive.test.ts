import assert from 'node:assert/strict';

import { faker } from '@faker-js/faker';
import { describe, it } from 'vitest';

import { FICTITIOUS_ARCHIVE_SEED, FictitiousArchive } from '../fictitious-archive/fictitious-archive';
import { LolfiReferential } from '../fictitious-archive/lolfi-referential';
import { FEMALE_FIRST_NAMES, MALE_FIRST_NAMES } from '../fictitious-archive/names';
import {
  FICTITIOUS_TRANSPARENCES,
  FIRST_SYNCHRONISED_PUBLICATION,
} from '../fictitious-archive/transparences-shape';
import { generateLolfiFiles } from '../src/generate-lolfi-files';
import { type LolfiArchiveContent } from '../src/types';

function fictitiousArchiveContent(): LolfiArchiveContent {
  faker.seed(FICTITIOUS_ARCHIVE_SEED);
  return new FictitiousArchive(faker).content();
}

const content = fictitiousArchiveContent();
const candidates = content.sessions.flatMap((s) => s.candidates);
const magistrats = [...new Map(candidates.map((c) => [c.id, c])).values()];

type Candidate = (typeof candidates)[number];

function share(predicate: (c: Candidate) => boolean, among: readonly Candidate[] = magistrats): number {
  return among.filter(predicate).length / among.length;
}

function sessionsWithTransparences() {
  return FICTITIOUS_TRANSPARENCES.map((transparence, index) => ({
    session: content.sessions[index]!,
    transparence,
  }));
}

describe('fictitious archive', () => {
  it('should be the same at each generation', () => {
    assert.deepStrictEqual(fictitiousArchiveContent(), content);
  });

  it('should publish every transparence late enough for staging to synchronise it', () => {
    const toTime = (date: string) => {
      const [day, month, year] = date.split('/').map(Number);
      return Date.UTC(year!, month! - 1, day);
    };

    for (const transparence of FICTITIOUS_TRANSPARENCES) {
      assert.ok(toTime(transparence.createdAt) >= toTime(FIRST_SYNCHRONISED_PUBLICATION), transparence.label);
    }
  });

  it('should hold the candidatures of each transparence of production', () => {
    assert.deepStrictEqual(
      content.sessions.map((s) => [s.label, s.candidates.length]),
      FICTITIOUS_TRANSPARENCES.map((t) => [t.label, t.candidatures]),
    );
  });

  it('should propose as many magistrats per formation as production', () => {
    for (const { session, transparence } of sessionsWithTransparences()) {
      const proposed = session.candidates.filter((c) => c.designated);
      const count = (formation: string) =>
        proposed.filter((c) => c.targetPoste.fonction!.formation === formation).length;

      assert.deepStrictEqual(
        { PARQUET: count('PARQUET'), SIEGE: count('SIEGE') },
        transparence.propositionsPerFormation,
        transparence.label,
      );
    }
  });

  it('should spread the propositions over as many postes as production', async () => {
    const files = new Map<string, string>();
    for await (const file of generateLolfiFiles(content, faker)) files.set(file.filename, file.buffer);
    const written = (name: string, tag: string) =>
      [...files.get(name)!.matchAll(new RegExp(`<${tag}>([^<]+)</${tag}>`, 'g'))].map((m) => m[1]);
    const writtenTargets = written('TRANSPARENCES.xml', 'num_emploi_cible');
    const writtenSessions = written('TRANSPARENCES.xml', 'num_session');

    for (const { session, transparence } of sessionsWithTransparences()) {
      const designatedPerPoste = [...Map.groupBy(session.candidates, (c) => c.targetPoste).values()].map(
        (ranked) => ranked.filter((c) => c.designated).length,
      );

      assert.strictEqual(
        new Set(writtenTargets.filter((_, index) => writtenSessions[index] === String(session.id))).size,
        transparence.postes,
        transparence.label,
      );

      assert.strictEqual(designatedPerPoste.length, transparence.postes, transparence.label);
      assert.strictEqual(
        designatedPerPoste.filter((count) => count === 0).length,
        transparence.postesWithoutProposition,
        transparence.label,
      );
      assert.strictEqual(
        designatedPerPoste.filter((count) => count > 1).length,
        transparence.postesWithSeveralPropositions,
        transparence.label,
      );
    }
  });

  it('should keep the auditeurs on the first grade', () => {
    const auditeurs = content.sessions[0]!.candidates.filter((c) => c.designated);

    assert.ok(auditeurs.every((c) => c.targetPoste.grade === 'G1'));
  });

  it('should keep the transparences of a single kind of poste to their fonctions', () => {
    const fonctions = (label: string) => [
      ...new Set(
        content.sessions
          .find((s) => s.label === label)!
          .candidates.filter((c) => c.designated)
          .map((c) => c.targetPoste.fonction!.id),
      ),
    ];

    assert.deepStrictEqual(fonctions('Transparence PG-PR de printemps').toSorted(), ['PG', 'PR']);
    assert.deepStrictEqual(fonctions('Transparence mutation intérêt du service'), ['SG']);
  });

  it('should give a profile to as many propositions as production', () => {
    for (const { session, transparence } of sessionsWithTransparences()) {
      const proposed = session.candidates.filter((c) => c.designated);

      assert.strictEqual(
        proposed.filter((c) => c.targetPoste.profile).length,
        transparence.propositionsWithProfile,
        transparence.label,
      );
    }
  });

  it('should propose in their own juridiction about as many magistrats as production', () => {
    for (const { session, transparence } of sessionsWithTransparences()) {
      const inPlace = session.candidates.filter(
        (c) => c.designated && c.poste.juridiction.id === c.targetPoste.juridiction.id,
      ).length;

      assert.ok(
        Math.abs(inPlace - transparence.propositionsInPlace) <= 3,
        `${transparence.label}: ${inPlace}`,
      );
    }
  });

  it('should hold about as many distinct magistrats as production', () => {
    for (const { session, transparence } of sessionsWithTransparences()) {
      const distinct = new Set(session.candidates.map((c) => c.id)).size;

      assert.ok(
        Math.abs(distinct - transparence.magistrats) <= transparence.magistrats * 0.1 + 1,
        `${transparence.label}: ${distinct}`,
      );
    }
  });

  it('should bring back magistrats from one transparence to another', () => {
    const sessionsPerMagistrat = Map.groupBy(candidates, (c) => c.id);
    const inSeveralSessions = [...sessionsPerMagistrat.values()].filter(
      (transparences) =>
        new Set(transparences.map((t) => content.sessions.findIndex((s) => s.candidates.includes(t)))).size >
        1,
    );

    assert.ok(inSeveralSessions.length > 100, `${inSeveralSessions.length}`);
  });

  it('should only apply twice to a poste as a magistrat who is not proposed on it', () => {
    const doubles = content.sessions.flatMap((session) =>
      [...Map.groupBy(session.candidates, (c) => c.targetPoste).values()].flatMap((ranked) =>
        [...Map.groupBy(ranked, (c) => c.id).values()].filter((same) => same.length > 1),
      ),
    );

    assert.ok(doubles.length > 0);
    assert.deepStrictEqual(
      doubles.filter((same) => same.some((c) => c.designated)),
      [],
    );
  });

  it('should spell out as many grades as propositions per formation', () => {
    for (const transparence of FICTITIOUS_TRANSPARENCES) {
      const grades = Object.values(transparence.propositionGrades).reduce(
        (sum, { equivalent, promotion }) => sum + equivalent + promotion,
        0,
      );
      const { PARQUET, SIEGE } = transparence.propositionsPerFormation;

      assert.strictEqual(grades, PARQUET + SIEGE, transparence.label);
    }
  });

  it('should never propose a magistrat twice in a transparence', () => {
    for (const session of content.sessions) {
      const proposed = session.candidates.filter((c) => c.designated).map((c) => c.id);

      assert.strictEqual(new Set(proposed).size, proposed.length);
    }
  });

  it('should number each candidature apart from its magistrat', () => {
    assert.strictEqual(new Set(candidates.map((c) => c.transparenceId)).size, candidates.length);
  });

  it('should rank the candidates of a poste', () => {
    for (const session of content.sessions) {
      for (const ranked of Map.groupBy(session.candidates, (c) => c.targetPoste).values()) {
        assert.deepStrictEqual(
          ranked.map((c) => c.rank),
          ranked.map((_, i) => i + 1),
        );
      }
    }
  });

  it('should leave without biography, dates or mailbox as many propositions as production', () => {
    for (const { session, transparence } of sessionsWithTransparences()) {
      const proposed = session.candidates.filter((c) => c.designated);

      assert.deepStrictEqual(
        {
          biography: proposed.filter((c) => !c.careerHistory).length,
          dates: proposed.filter((c) => !c.gradeDate && !c.installationDate).length,
          email: proposed.filter((c) => !c.email).length,
        },
        {
          biography: transparence.propositionsWithoutBiography,
          dates: transparence.propositionsWithoutCareerDates,
          email: transparence.propositionsWithoutEmail,
        },
        transparence.label,
      );
    }
  });

  it('should leave unassigned about as many propositions as production', () => {
    for (const { session, transparence } of sessionsWithTransparences()) {
      const unassigned = session.candidates.filter(
        (c) => c.designated && c.poste.juridiction.id === 'SANS AFFECTATION',
      ).length;
      const expected = transparence.propositionsWithoutAssignment;

      assert.ok(Math.abs(unassigned - expected) <= 5, `${transparence.label}: ${unassigned}`);
    }
  });

  it('should propose overseas about as many magistrats as production', () => {
    const overseas = (juridiction: { id: string; postalCode?: string }) =>
      /^9[78]\d{3}/.test(juridiction.postalCode ?? '') ||
      /(CAYENNE|MAMOUDZOU|SAINT MARTIN|SAINT LAURENT DU MARONI)$/.test(juridiction.id);

    for (const { session, transparence } of sessionsWithTransparences()) {
      const count = session.candidates.filter(
        (c) => c.designated && (overseas(c.targetPoste.juridiction) || overseas(c.poste.juridiction)),
      ).length;

      assert.ok(Math.abs(count - transparence.propositionsOverseas) <= 3, `${transparence.label}: ${count}`);
    }
  });

  it('should hold names with an apostrophe', () => {
    assert.ok(magistrats.some((c) => c.lastName.includes("'")));
  });

  it('should only propose a fonction at a grade it has', () => {
    const referential = new LolfiReferential();

    for (const { session, transparence } of sessionsWithTransparences()) {
      const guaranteed = new Set(transparence.guaranteedPostes?.map((p) => p.fonctionId));
      const impossible = session.candidates
        .filter((c) => c.designated && !guaranteed.has(c.targetPoste.fonction!.id))
        .filter(
          ({ targetPoste: { fonction: f, grade } }) =>
            !referential.posteKindsOf(f!.id).some((kind) => kind.grade === grade),
        )
        .map((c) => `${c.targetPoste.fonction!.id} ${c.targetPoste.grade}`);

      assert.deepStrictEqual(impossible, [], transparence.label);
    }
  });

  it('should sort the postes by descending grade, those of a poste following one another', () => {
    const gradeOrder = ['G3sup', 'G3', 'G2', 'G1'];

    for (const session of content.sessions) {
      const sorted = session.candidates.toSorted((a, b) => a.posteSort! - b.posteSort!);
      const grades = sorted.map((c) => gradeOrder.indexOf(c.targetPoste.grade!));
      const postes = sorted.map((c) => c.targetPoste);

      assert.deepStrictEqual(
        grades,
        grades.toSorted((a, b) => a - b),
      );
      assert.strictEqual(
        postes.filter((poste, index) => poste !== postes[index - 1]).length,
        new Set(postes).size,
      );
    }
  });

  it('should propose a candidate for each guaranteed poste', () => {
    for (const { session, transparence } of sessionsWithTransparences()) {
      const proposed = session.candidates.filter((c) => c.designated);

      for (const poste of transparence.guaranteedPostes ?? []) {
        assert.ok(
          proposed.some(
            (c) =>
              c.targetPoste.fonction?.id === poste.fonctionId &&
              c.targetPoste.grade === poste.grade &&
              c.targetPoste.juridiction.id === poste.juridictionId &&
              (!poste.proposedCandidatePositionAdministrative ||
                c.positionAdministrative === poste.proposedCandidatePositionAdministrative),
          ),
          `${poste.fonctionId} ${poste.juridictionId}`,
        );
      }
    }
  });

  it('should give propositions every case the application treats apart', () => {
    const proposed = candidates.filter((c) => c.designated);
    const overseas = (postalCode?: string) => /^9[78]/.test(postalCode ?? '');

    assert.ok(proposed.some((c) => overseas(c.targetPoste.juridiction.postalCode)));
    assert.ok(proposed.some((c) => c.targetPoste.profile));
    assert.ok(proposed.some((c) => c.positionAdministrative === 'DET'));
    assert.ok(proposed.some((c) => c.positionAdministrative === 'CPR'));
    assert.ok(proposed.some((c) => c.poste.juridiction.id === 'SANS AFFECTATION'));
    assert.ok(proposed.some((c) => c.marriedName));
    assert.ok(proposed.some((c) => !c.phone));
  });

  it('should follow the shares observed on staging', () => {
    const women = magistrats.filter((c) => c.civilite === 'MME');
    const men = magistrats.filter((c) => c.civilite === 'M.');

    assert.ok(Math.abs(share((c) => c.civilite === 'MME') - 0.72) < 0.04);
    assert.ok(Math.abs(share((c) => !!c.marriedName, women) - 0.247) < 0.04);
    assert.ok(share((c) => !!c.marriedName, men) < 0.03);
    assert.ok(Math.abs(share((c) => c.positionAdministrative === 'DET') - 0.021) < 0.02);
    assert.ok(Math.abs(share((c) => !!c.phone) - 0.67) < 0.04);
  });

  it('should mostly declare married the women who bear a married name', () => {
    const women = magistrats.filter((c) => c.civilite === 'MME');
    const married = (c: Candidate) => c.maritalStatus === 'M';

    assert.ok(
      share(
        married,
        women.filter((c) => c.marriedName),
      ) > 0.75,
    );
    assert.ok(
      share(
        married,
        women.filter((c) => !c.marriedName),
      ) < 0.2,
    );
  });

  it('should give a first name that matches the civilité', () => {
    const female = new Set<string>(FEMALE_FIRST_NAMES);
    const male = new Set<string>(MALE_FIRST_NAMES);

    for (const c of magistrats) {
      assert.ok((c.civilite === 'MME' ? female : male).has(c.firstName), c.firstName);
    }
  });

  it('should never use an actual phone number nor mailbox', () => {
    for (const c of magistrats) {
      if (c.email) assert.match(c.email, /@JUSTICE\.EXAMPLE$/);
      if (c.phone) assert.match(c.phone.replace(/\D/g, ''), /^(06)?3998/);
    }
  });

  it('should give an age that matches the grade', () => {
    const ages = { G1: [26, 56], G2: [33, 67], G3: [45, 67], G3sup: [50, 69] };

    for (const c of magistrats) {
      const [day, month, year] = c.birthDate!.split('/').map(Number);
      const age = (Date.UTC(2026, 9, 1) - Date.UTC(year!, month! - 1, day)) / (365.25 * 24 * 3600 * 1000);
      const [youngest, oldest] = ages[c.poste.grade!];
      assert.ok(age >= youngest! && age <= oldest! + 1, `${c.poste.grade} at ${age}`);
    }
  });

  it('should never let a magistrat target the poste held', () => {
    const holdingTheTarget = candidates.filter(
      (c) =>
        c.poste.fonction?.id === c.targetPoste.fonction?.id &&
        c.poste.juridiction.id === c.targetPoste.juridiction.id,
    );

    assert.deepStrictEqual(holdingTheTarget, []);
  });

  it('should date no career event after the reference date', () => {
    const reference = Date.UTC(2026, 9, 1);

    for (const c of magistrats) {
      for (const date of [c.gradeDate, c.installationDate, c.nominationDate].filter((d) => d !== undefined)) {
        const [day, month, year] = date.split('/').map(Number);
        assert.ok(Date.UTC(year!, month! - 1, day) <= reference, `${c.poste.grade} ${date}`);
      }
    }
  });

  it('should write the biography as LOLFI does', () => {
    const auditeur = String.raw`- (Aud|Auditric) Just \d\d/\d\d/\d{4} \(ins\.\d\d/\d\d/\d{4}\)\.`;

    for (const c of magistrats.filter((c) => c.careerHistory)) {
      assert.match(c.careerHistory!, new RegExp(`^${auditeur}( - [^-].*\\.)*$`));
    }
  });

  it('should attach detached magistrats to no fonction', () => {
    for (const c of magistrats.filter((c) => c.positionAdministrative === 'DET')) {
      assert.strictEqual(c.poste.juridiction.id, 'DETACHEMENT');
      assert.strictEqual(c.poste.fonction, undefined);
    }
  });

  it('should hold the whole corps of production, most of it candidate to nothing', () => {
    const others = content.magistrats!;
    const ids = new Set([...magistrats, ...others].map((m) => m.id));

    assert.strictEqual(ids.size, 10_721);
    assert.ok(others.every((m) => !magistrats.some((c) => c.id === m.id)));
    assert.ok(others.some((m) => !m.email));
    assert.ok(others.some((m) => !m.careerHistory));
  });

  it('should place the magistrats of the veille des postes as in production', () => {
    const corps = [...magistrats, ...content.magistrats!];
    const magistratsOf = (fonctionId: string, juridictionType: string) =>
      corps.filter(
        (m) => m.poste.fonction?.id === fonctionId && m.poste.juridiction.juridictionType === juridictionType,
      );
    const juridictionsOf = (magistrats: readonly { poste: { juridiction: { id: string } } }[]) =>
      new Set(magistrats.map((m) => m.poste.juridiction.id)).size;

    assert.deepStrictEqual(
      ['PP', 'PC', 'C', 'C SE', 'CR'].map((fonctionId) => magistratsOf(fonctionId, 'CC').length),
      [1, 7, 119, 8, 84],
    );
    assert.deepStrictEqual(
      ['G1', 'G2'].map((grade) => magistratsOf('ACC', 'CC').filter((m) => m.poste.grade === grade).length),
      [4, 8],
    );
    assert.deepStrictEqual(
      [magistratsOf('PP', 'CA').length, juridictionsOf(magistratsOf('PP', 'CA'))],
      [35, 35],
    );
    assert.deepStrictEqual(
      [magistratsOf('P', 'TJ').length, juridictionsOf(magistratsOf('P', 'TJ'))],
      [160, 159],
    );
  });

  it('should leave a few magistrats of the veille des postes proposed or beyond the retirement age', () => {
    const watched = ({ poste }: { poste: Candidate['poste'] }) =>
      ['ACC CC', 'C CC', 'C SE CC', 'CR CC', 'P TJ', 'PC CC', 'PP CA', 'PP CC'].includes(
        `${poste.fonction?.id} ${poste.juridiction.juridictionType}`,
      );
    const yearsSince = (date: string) => {
      const [day, month, year] = date.split('/').map(Number);
      return (Date.UTC(2026, 9, 1) - Date.UTC(year!, month! - 1, day)) / (365.25 * 24 * 3600 * 1000);
    };
    const watchedMagistrats = [...magistrats, ...content.magistrats!].filter(watched);
    const beyondRetirement = watchedMagistrats.filter((m) => yearsSince(m.birthDate!) >= 67);
    const closeToSeven = watchedMagistrats.filter(
      (m) =>
        m.installationDate && yearsSince(m.installationDate) >= 6.5 && yearsSince(m.installationDate) < 7,
    );
    const atCourDeCassation = (m: { poste: Candidate['poste'] }) =>
      m.poste.juridiction.juridictionType === 'CC';
    const presidentsOfTj = (m: { poste: Candidate['poste'] }) => m.poste.fonction?.id === 'P';

    assert.strictEqual(magistrats.filter(watched).length, 19);
    assert.strictEqual(beyondRetirement.filter(atCourDeCassation).length, 9);
    assert.ok(
      beyondRetirement.some((m) => atCourDeCassation(m) && m.poste.fonction?.id === 'PP'),
      'the premier président of the Cour de cassation',
    );
    assert.strictEqual(beyondRetirement.filter(presidentsOfTj).length, 1);
    assert.ok(closeToSeven.filter(presidentsOfTj).length >= 2);
    assert.ok(
      !closeToSeven.some((m) => presidentsOfTj(m) && beyondRetirement.includes(m)),
      'each case has magistrats of its own',
    );
    const tjPresidents = watchedMagistrats.filter(presidentsOfTj);
    const sharedJuridiction = tjPresidents.find((m) =>
      tjPresidents.some((other) => other !== m && other.poste.juridiction.id === m.poste.juridiction.id),
    )!.poste.juridiction.id;
    assert.ok(
      tjPresidents
        .filter((m) => m.poste.juridiction.id === sharedJuridiction)
        .every((m) => !beyondRetirement.includes(m) && !closeToSeven.includes(m)),
      'the TJ led by two presidents is another case',
    );
  });

  it('should give a few magistrats the grades of before the reform', () => {
    const legacy = [...magistrats, ...content.magistrats!].filter((m) => m.legacyGrade);

    assert.deepStrictEqual(
      Object.fromEntries(
        [...Map.groupBy(legacy, (m) => m.legacyGrade).entries()].map(([grade, list]) => [grade, list.length]),
      ),
      { I: 1, II: 27, MH: 1 },
    );
  });

  it('should write the grades of before the reform so that the ingestion knows them', async () => {
    const files = new Map<string, string>();
    for await (const file of generateLolfiFiles(content, faker)) files.set(file.filename, file.buffer);

    for (const grade of ['I', 'II', 'MH']) {
      assert.match(files.get('GRADES.xml')!, new RegExp(`<grade>${grade}</grade>`));
      assert.match(files.get('MAGISTRATS.xml')!, new RegExp(`<grade>${grade}</grade>`));
    }
  });

  it('should only differ by the magistrats who left and the withdrawn wishes in the archive of the next import', async () => {
    const filesOf = async (departures: boolean) => {
      faker.seed(FICTITIOUS_ARCHIVE_SEED);
      const archive = new FictitiousArchive(faker);
      const drawn = archive.content();
      const files = new Map<string, string>();
      for await (const file of generateLolfiFiles(
        departures ? archive.afterDepartures(drawn) : drawn,
        faker,
      )) {
        files.set(file.filename, file.buffer);
      }
      return files;
    };
    const first = await filesOf(false);
    const next = await filesOf(true);
    const ids = (files: Map<string, string>) =>
      [...files.get('MAGISTRATS.xml')!.matchAll(/<id>(\d+)<\/id>/g)].map((m) => m[1]);

    for (const [name, buffer] of first) {
      if (!['DESIDERATA.xml', 'MAGISTRATS.xml'].includes(name))
        assert.strictEqual(next.get(name), buffer, name);
    }
    const wishes = (files: Map<string, string>) =>
      new Set(
        files
          .get('DESIDERATA.xml')!
          .matchAll(/<num_desiderata>(\d+)</g)
          .map((m) => m[1]),
      );
    assert.strictEqual(wishes(first).size, candidates.length);
    assert.strictEqual(wishes(first).size - wishes(next).size, 6);
    assert.ok(wishes(first).isSupersetOf(wishes(next)));
    assert.strictEqual(ids(first).length - ids(next).length, 444);
    assert.ok(new Set(ids(first)).isSupersetOf(new Set(ids(next))));
  });

  it('should keep the transparences of a proposed magistrat who left', () => {
    faker.seed(FICTITIOUS_ARCHIVE_SEED);
    const archive = new FictitiousArchive(faker);
    const drawn = archive.content();
    const absent = new Set(archive.afterDepartures(drawn).absentMagistratIds);
    const transparences = drawn.sessions.flatMap((s) => s.candidates).filter((c) => absent.has(c.id!));

    assert.strictEqual(transparences.filter((c) => c.designated).length, 1);
    assert.strictEqual(transparences.length, 3);
  });

  it('should produce files the ingestion accepts', async () => {
    const files = new Map<string, string>();
    for await (const file of generateLolfiFiles(content, faker)) files.set(file.filename, file.buffer);

    const juridictions = files.get('JURIDICTIONS.xml')!;
    const written = [
      ...juridictions.matchAll(/<codejur>([^<]+)<\/codejur>[\s\S]*?<libelle>([^<]+)<\/libelle>/g),
    ];
    assert.deepStrictEqual(
      written.map(([, id, label]) => `${id} ${label?.replaceAll('&amp;', '&')}`).sort(),
      content.juridictions!.map((j) => `${j.id} ${j.label}`).sort(),
    );
    assert.doesNotMatch(juridictions, /<ville_jur><\/ville_jur>|cour d'appel \+/);
    assert.doesNotMatch(files.get('SESSIONS.xml')!, /\(\d+\)<\/libelle>/);
    assert.match(
      files.get('POSADS.xml')!,
      /<libelle>Détachement<\/libelle>\n<posad>DET<\/posad>\n<reel>0<\/reel>/,
    );
    assert.match(
      files.get('POSADS.xml')!,
      /<libelle>[^<]+<\/libelle>\n<posad>P80<\/posad>\n<reel>0,8<\/reel>/,
    );

    const ressorts = new Set([...juridictions.matchAll(/<ressort>([^<]+)<\/ressort>/g)].map((m) => m[1]));
    const codes = new Set([...juridictions.matchAll(/<codejur>([^<]+)<\/codejur>/g)].map((m) => m[1]));
    assert.deepStrictEqual(
      [...ressorts].filter((r) => !codes.has(r)),
      [],
    );

    const unique = (file: string, tag: string) => {
      const values = [...files.get(file)!.matchAll(new RegExp(`<${tag}>([^<]+)</${tag}>`, 'g'))].map(
        (m) => m[1],
      );
      assert.strictEqual(new Set(values).size, values.length, `${file} ${tag}`);
    };
    unique('MAGISTRATS.xml', 'id');
    unique('CANDIDATS.xml', 'num_candidat');
    unique('POSTES_2.xml', 'num_emploi_cible');
    unique('TRANSPARENCES.xml', 'num_transparence');
  });
});
