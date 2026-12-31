import { type Faker } from '@faker-js/faker';

import {
  type LolfiArchiveContent,
  type LolfiCandidate,
  LolfiFormationEnum,
  type LolfiGradeEnum,
  type LolfiJuridiction,
  type LolfiLegacyGrade,
  type LolfiMagistrat,
  type LolfiPoste,
} from '../src';

import { LolfiReferential, type PosteKind } from './lolfi-referential';
import { AGE, drawMagistratCareer, FULL_TIME } from './magistrat-career';
import { drawMagistratIdentity } from './magistrat-identity';
import { Random } from './random';
import {
  FICTITIOUS_TRANSPARENCES,
  type FictitiousTransparence,
  type GuaranteedPoste,
} from './transparences-shape';
import {
  AGES_BEYOND_RETIREMENT,
  OLDEST_DRAWN_AGE,
  WATCHED_DATED_SHARE,
  WATCHED_IN_SESSIONS,
  WATCHED_POSITIONS_ADMINISTRATIVES,
  watchedPosteOf,
  YEARS_CLOSE_TO_SEVEN,
} from './veille-des-postes-shape';

type FictitiousCandidate = LolfiCandidate;
type FictitiousMagistrat = LolfiMagistrat;

type DrawnProposition = { fonctionId: string; grade: LolfiGradeEnum; promotion: boolean };
type Posting = {
  poste: LolfiPoste;
  propositions: { positionAdministrativeId?: string; promotion: boolean }[];
};

type PropositionTraits = {
  withLegacyGrade: boolean;
  withoutAssignment: boolean;
  withoutBiography: boolean;
  withoutCareerDates: boolean;
  withoutEmail: boolean;
};

/* The same seed gives the same magistrats, so that local and staging hold the same data */
export const FICTITIOUS_ARCHIVE_SEED = 2026;

const PROMOTION_SHARE = 0.49;
const SAME_FORMATION_SHARE = 0.8;
/* Production counts 2 365 magistrats transparence by transparence, for 1 736 distinct people */
const CANDIDATE_OF_AN_EARLIER_TRANSPARENCE_SHARE = 0.27;
/* The proposed magistrats of production on 2026-11-06 */
const POSITIONS_ADMINISTRATIVES = new Map([
  ['PT', 1046],
  ['DET', 24],
  ['IEC', 17],
  ['P80', 14],
  ['PF8', 11],
  ['PT5', 9],
  ['CPR', 5],
  ['D4B', 5],
  ['PT6', 4],
  ['P90', 3],
  ['D47-2', 3],
  ['D47-1', 2],
]);
const DETACHED = 'DET';
const NOT_ASSIGNED = ['CPR', 'D47-1', 'D47-2', 'D4B'];
const ASSIGNED_POSITIONS_ADMINISTRATIVES = new Map(
  [...POSITIONS_ADMINISTRATIVES].filter(([id]) => !NOT_ASSIGNED.includes(id)),
);

/* The actual profiles are internal to the ministry, whereas this repository is public */
const PROFILES = [
  'Chambre sociale',
  'Mobilité de courte durée',
  'Pôle antiterroriste',
  'Pôle économique et financier',
  'Profil JIRS',
  'Profil assises',
  'Profil civil',
  'Profil financier',
  'Profil pénal',
  'Profil social',
];
const LOWER_GRADE: Record<LolfiGradeEnum, LolfiGradeEnum | undefined> = {
  G1: undefined,
  G2: 'G1',
  G3: 'G2',
  G3sup: 'G3',
};

/* The corps held by production on 2026-11-06 */
const MAGISTRATS_COUNT = 10_721;
const OTHER_MAGISTRATS_GRADES = new Map<LolfiGradeEnum, number>([
  ['G1', 3491],
  ['G2', 5688],
  ['G3', 1098],
  ['G3sup', 415],
]);
const OTHER_MAGISTRATS_WITHOUT_EMAIL_SHARE = 0.008;
const OTHER_MAGISTRATS_WITHOUT_BIOGRAPHY_SHARE = 0.005;
const OTHER_MAGISTRATS_LEGACY_GRADES: readonly LolfiLegacyGrade[] = [
  ...Array<'II'>(11).fill('II'),
  'I',
  'MH',
];
const INTEGRATED = 'IEC';
/* 444 inactive magistrats in production: 441 candidate to nothing, 2 candidates and a single one proposed */
const LEAVERS_AMONG_OTHER_MAGISTRATS = 441;
const WISHES_WITHDRAWN = { notProposed: 5, proposed: 1 };

const FIRST_SESSION_ID = 15_901;
const FIRST_MAGISTRAT_ID = 9_000_001;
const FIRST_TRANSPARENCE_ID = 8_000_001;
const FIRST_WISH_ID = 7_000_001;
const GRADES_FROM_THE_HIGHEST: readonly LolfiGradeEnum[] = ['G3sup', 'G3', 'G2', 'G1'];

export class FictitiousArchive {
  readonly #random: Random;
  readonly #referential = new LolfiReferential();
  readonly #magistrats: FictitiousMagistrat[] = [];
  readonly #watched = new Set<FictitiousMagistrat>();
  readonly #watchedInSessions = new Set<FictitiousMagistrat>();
  #nextMagistratId = FIRST_MAGISTRAT_ID;
  #nextTransparenceId = FIRST_TRANSPARENCE_ID;
  #nextWishId = FIRST_WISH_ID;

  constructor(faker: Faker) {
    this.#random = new Random(faker);
  }

  content(): LolfiArchiveContent {
    const referential = this.#referential;
    /* First, so that the transparences may pick some of these magistrats and the others complete the corps */
    this.#drawWatchedMagistrats();
    const sessions = FICTITIOUS_TRANSPARENCES.map((transparence, index) => ({
      candidates: this.#drawCandidates(transparence, this.#drawPostings(transparence)),
      createdAt: transparence.createdAt,
      id: FIRST_SESSION_ID + index,
      label: transparence.label,
    }));

    return {
      fonctions: referential.fonctions,
      juridictions: referential.juridictions,
      juridictionTypes: referential.juridictionTypes,
      magistrats: [
        ...[...this.#watched].filter((magistrat) => !this.#watchedInSessions.has(magistrat)),
        ...this.#drawOtherMagistrats(),
      ],
      positionsAdministratives: referential.positionsAdministratives,
      sessions,
    };
  }

  #reusable(magistrat: FictitiousMagistrat): boolean {
    return (
      !this.#watched.has(magistrat) ||
      this.#watchedInSessions.has(magistrat) ||
      this.#watchedInSessions.size < WATCHED_IN_SESSIONS
    );
  }

  #reuse(magistrat: FictitiousMagistrat): FictitiousMagistrat {
    if (this.#watched.has(magistrat)) this.#watchedInSessions.add(magistrat);
    return magistrat;
  }

  #drawWatchedMagistrats(): void {
    const kinds = this.#referential.posteKindsWhere((kind) => !!watchedPosteOf(kind));

    for (const [watched, sameFonction] of Map.groupBy(kinds, (kind) => watchedPosteOf(kind)!)) {
      const { fonctionId, juridictionType } = watched;
      const grades = this.#random.shuffle(
        sameFonction.flatMap((kind) => Array<LolfiGradeEnum>(kind.magistrats).fill(kind.grade)),
      );
      const seats = this.#seatsOf(juridictionType, grades.length, watched.sharedSeats ?? 0);

      const beyondRetirement = watched.magistratsBeyondRetirement ?? 0;
      const closeToSeven = watched.magistratsCloseToSevenYears ?? 0;

      grades.forEach((grade, index) => {
        /* each case has magistrats of its own: the first ones beyond 67, the next ones close to seven years */
        const isBeyondRetirement = index < beyondRetirement;
        const isCloseToSeven = !isBeyondRetirement && index < beyondRetirement + closeToSeven;

        this.#watched.add(
          this.#newMagistrat({
            age: isBeyondRetirement
              ? this.#random.int(AGES_BEYOND_RETIREMENT.min, AGES_BEYOND_RETIREMENT.max)
              : Math.min(
                  OLDEST_DRAWN_AGE,
                  Math.round(this.#random.followingDeciles(watched.ages ?? AGE[grade])),
                ),
            dated: isCloseToSeven || this.#random.chance(WATCHED_DATED_SHARE),
            formation: this.#referential.fonction(fonctionId).formation,
            grade,
            inPlace: false,
            positionAdministrativeId: this.#random.pickWeighted(WATCHED_POSITIONS_ADMINISTRATIVES),
            poste: this.#heldPoste(fonctionId, grade, seats[index]!),
            yearsOnPoste: isCloseToSeven
              ? this.#random.int(YEARS_CLOSE_TO_SEVEN.min * 100, YEARS_CLOSE_TO_SEVEN.max * 100) / 100
              : watched.yearsOnPoste && this.#random.followingDeciles(watched.yearsOnPoste),
          }),
        );
      });
    }
  }

  /* A juridiction per magistrat while juridictions remain, the shared seats going to a second magistrat of the last juridictions, away
     from the first magistrats that the alert cases take */
  #seatsOf(juridictionType: string, magistrats: number, sharedSeats: number): LolfiJuridiction[] {
    const juridictions = this.#random.shuffle(this.#referential.juridictionsOf(juridictionType));
    const alone = magistrats - sharedSeats;

    return Array.from(
      { length: magistrats },
      (_, index) =>
        juridictions[(index < alone ? index : alone - 1 - (index - alone)) % juridictions.length]!,
    );
  }

  afterDepartures(content: LolfiArchiveContent): LolfiArchiveContent {
    const candidates = content.sessions.flatMap((session) => session.candidates);
    const appliedOnce = candidates.filter(
      (candidate) => candidates.filter((c) => c.id === candidate.id).length === 1,
    );
    const proposed = appliedOnce.find((candidate) => candidate.designated)!;
    const notProposed = appliedOnce.filter((candidate) => !candidate.designated).slice(0, 2);
    const others = content.magistrats!.slice(-LEAVERS_AMONG_OTHER_MAGISTRATS);

    return {
      ...content,
      absentMagistratIds: [proposed, ...notProposed, ...others].map((magistrat) => magistrat.id!),
      sessions: [...content.sessions.slice(0, -1), this.#withWithdrawnWishes(content.sessions.at(-1)!)],
    };
  }

  /* A withdrawn wish leaves DESIDERATA.xml alone: LOLFI keeps the candidature in the transparence */
  #withWithdrawnWishes(session: LolfiArchiveContent['sessions'][number]) {
    const withdrawn = new Set([
      ...session.candidates.filter((c) => c.designated).slice(0, WISHES_WITHDRAWN.proposed),
      ...session.candidates.filter((c) => !c.designated).slice(0, WISHES_WITHDRAWN.notProposed),
    ]);

    return {
      ...session,
      candidates: session.candidates.map((candidate) =>
        withdrawn.has(candidate) ? { ...candidate, desiderataId: null } : candidate,
      ),
    };
  }

  #drawOtherMagistrats(): LolfiMagistrat[] {
    const parquetShare = this.#parquetShareOfTheCorps();
    const count = MAGISTRATS_COUNT - this.#magistrats.length;

    return Array.from({ length: count }, (_, index) =>
      this.#newMagistrat({
        formation: this.#random.chance(parquetShare) ? 'PARQUET' : 'SIEGE',
        grade: this.#random.pickWeighted(OTHER_MAGISTRATS_GRADES),
        inPlace: false,
        traits: {
          withLegacyGrade: false,
          withoutAssignment: false,
          withoutBiography: this.#random.chance(OTHER_MAGISTRATS_WITHOUT_BIOGRAPHY_SHARE),
          withoutCareerDates: false,
          withoutEmail: this.#random.chance(OTHER_MAGISTRATS_WITHOUT_EMAIL_SHARE),
        },
        ...(OTHER_MAGISTRATS_LEGACY_GRADES[index] && {
          legacyGrade: OTHER_MAGISTRATS_LEGACY_GRADES[index],
        }),
      }),
    );
  }

  #parquetShareOfTheCorps(): number {
    const postes = (formation: LolfiFormationEnum) =>
      [...this.#referential.posteKindsWeightedByCount({ formation }).values()].reduce((a, b) => a + b, 0);

    return postes('PARQUET') / (postes('PARQUET') + postes('SIEGE'));
  }

  #drawPostings(transparence: FictitiousTransparence): Posting[] {
    const occupied = new Map<string, number>();
    const guaranteedPostes = transparence.guaranteedPostes ?? [];

    const guaranteed = guaranteedPostes.map((poste) => ({
      poste: this.#guaranteedTargetPoste(poste, occupied),
      propositions: [
        {
          positionAdministrativeId: poste.proposedCandidatePositionAdministrative,
          promotion: this.#random.chance(PROMOTION_SHARE),
        },
      ],
    }));
    const groups = this.#groupByPoste(
      this.#drawPropositions(transparence),
      transparence.postes - transparence.postesWithoutProposition - guaranteed.length,
      transparence.postesWithSeveralPropositions,
    );
    const guaranteedOverseas = guaranteed.filter(({ poste }) =>
      this.#referential.isOverseas(poste.juridiction),
    ).length;
    const overseas = this.#overseasGroups(groups, transparence.propositionsOverseas - guaranteedOverseas);
    const proposed = groups.map((propositions) => ({
      poste: this.#drawTargetPoste(propositions[0]!, occupied, overseas.has(propositions)),
      propositions,
    }));
    const unproposed = Array.from({ length: transparence.postesWithoutProposition }, () => ({
      poste: this.#drawTargetPoste(this.#drawUnproposedPoste(transparence), occupied, false),
      propositions: [],
    }));

    this.#giveProfiles(proposed, transparence.propositionsWithProfile);
    return [...guaranteed, ...proposed, ...unproposed];
  }

  #drawPropositions(transparence: FictitiousTransparence): DrawnProposition[] {
    const grades = this.#random.shuffle(
      Object.entries(transparence.propositionGrades).flatMap(([grade, { equivalent, promotion }]) => [
        ...Array.from({ length: equivalent }, () => ({ grade: grade as LolfiGradeEnum, promotion: false })),
        ...Array.from({ length: promotion }, () => ({ grade: grade as LolfiGradeEnum, promotion: true })),
      ]),
    );
    const left = { ...transparence.propositionsPerFormation };
    for (const { fonctionId } of transparence.guaranteedPostes ?? []) {
      left[this.#referential.fonction(fonctionId).formation]--;
    }

    /* The fonctions with the fewest possible grades choose first, or the others would leave them none */
    const requests = Object.entries(transparence.propositionFonctions)
      .map(([fonctionId, count]) => ({
        count,
        fonctionId,
        held: new Set(this.#referential.posteKindsOf(fonctionId).map((kind) => kind.grade)),
      }))
      .toSorted((a, b) => a.held.size - b.held.size || b.count - a.count);

    const propositions = requests.flatMap(({ count, fonctionId, held }, index) => {
      left[this.#referential.fonction(fonctionId).formation] -= count;
      const wantedLater = (grade: LolfiGradeEnum) =>
        requests.slice(index + 1).filter((request) => request.held.has(grade)).length;

      return Array.from({ length: count }, () => {
        const fitting = grades.filter(({ grade }) => held.has(grade));
        const drawn = fitting.length
          ? fitting.reduce((best, next) => (wantedLater(next.grade) < wantedLater(best.grade) ? next : best))
          : grades[0]!;
        grades.splice(grades.indexOf(drawn), 1);
        return { fonctionId, grade: drawn.grade, promotion: drawn.promotion };
      });
    });

    for (const formation of Object.values(LolfiFormationEnum)) {
      for (let drawnCount = 0; drawnCount < left[formation]; drawnCount++) {
        const drawn = grades.pop();
        if (!drawn) throw new Error(`Fewer grades than propositions in ${transparence.label}`);
        const gradeKinds = this.#referential.posteKindsWeightedByCount({ formation, grade: drawn.grade });
        const kinds = gradeKinds.size
          ? gradeKinds
          : this.#referential.posteKindsWeightedByCount({ formation });
        const kind = this.#random.pickWeighted(kinds);
        propositions.push({ fonctionId: kind.fonctionId, grade: kind.grade, promotion: drawn.promotion });
      }
    }

    return propositions;
  }

  #drawUnproposedPoste(transparence: FictitiousTransparence): DrawnProposition {
    const kind = this.#random.pickWeighted(
      this.#referential.posteKindsWeightedByCount({ formation: this.#drawFormation(transparence) }),
    );
    return { fonctionId: kind.fonctionId, grade: kind.grade, promotion: false };
  }

  #drawFormation(transparence: FictitiousTransparence): LolfiFormationEnum {
    const { PARQUET, SIEGE } = transparence.propositionsPerFormation;
    return this.#random.chance(PARQUET / (PARQUET + SIEGE)) ? 'PARQUET' : 'SIEGE';
  }

  #groupByPoste(
    propositions: readonly DrawnProposition[],
    postes: number,
    postesWithSeveral: number,
  ): DrawnProposition[][] {
    const sameKind = [...Map.groupBy(propositions, (p) => `${p.fonctionId}+${p.grade}`).values()].map(
      (group) => ({ alone: [...group], shared: [] as DrawnProposition[][] }),
    );
    let merges = propositions.length - postes;

    for (let shared = 0; shared < postesWithSeveral && merges > 0; shared++, merges--) {
      const hosts = sameKind.filter(({ alone }) => alone.length >= 2);
      if (!hosts.length) break;
      const host = this.#random.pick(hosts);
      host.shared.push(host.alone.splice(0, 2));
    }

    for (; merges > 0; merges--) {
      const hosts = sameKind.filter(({ alone, shared }) => alone.length > 0 && shared.length > 0);
      if (!hosts.length) break;
      const host = this.#random.pick(hosts);
      this.#random.pick(host.shared).push(host.alone.pop()!);
    }

    return sameKind.flatMap(({ alone, shared }) => [...alone.map((proposition) => [proposition]), ...shared]);
  }

  #overseasGroups(
    groups: readonly DrawnProposition[][],
    propositionsOverseas: number,
  ): ReadonlySet<DrawnProposition[]> {
    const overseas = new Set<DrawnProposition[]>();
    let left = propositionsOverseas;

    for (const group of this.#random.shuffle(groups)) {
      const reachable = this.#referential
        .posteKindsOf(group[0]!.fonctionId)
        .some((kind) => this.#referential.juridictionsOfSide(kind.juridictionType, true).length > 0);
      if (!reachable || group.length > left) continue;
      overseas.add(group);
      left -= group.length;
    }

    return overseas;
  }

  #giveProfiles(postings: readonly Posting[], propositionsWithProfile: number): void {
    const bySize = postings.toSorted((a, b) => a.propositions.length - b.propositions.length);
    let given = 0;

    for (const { poste, propositions } of bySize) {
      if (given + propositions.length > propositionsWithProfile) continue;
      poste.profile = this.#random.pick(PROFILES);
      given += propositions.length;
    }
  }

  #guaranteedTargetPoste(poste: GuaranteedPoste, occupied: Map<string, number>): LolfiPoste {
    const key = `${poste.fonctionId}+${poste.juridictionId}`;
    occupied.set(key, (occupied.get(key) ?? 0) + 1);

    return {
      fonction: this.#referential.fonction(poste.fonctionId),
      grade: poste.grade,
      juridiction: this.#referential.juridiction(poste.juridictionId),
      profileId: null,
      seat: poste.seat,
    };
  }

  #drawTargetPoste(
    proposition: DrawnProposition,
    occupied: Map<string, number>,
    overseas: boolean,
  ): LolfiPoste {
    const { fonctionId, grade } = proposition;
    const allKinds = this.#referential.posteKindsOf(fonctionId);
    const sideKinds = allKinds.filter(
      (kind) => this.#referential.juridictionsOfSide(kind.juridictionType, overseas).length > 0,
    );
    const reachableKinds = sideKinds.length ? sideKinds : allKinds;
    const gradeKinds = reachableKinds.filter((kind) => kind.grade === grade);
    const kinds = gradeKinds.length ? gradeKinds : reachableKinds;
    const kind = this.#random.pickWeighted(new Map(kinds.map((k) => [k, k.count])));
    const juridiction = this.#drawJuridiction(kind.juridictionType, overseas);

    /* Several postes of the same fonction in a juridiction are distinct postes in LOLFI */
    const key = `${fonctionId}+${juridiction.id}`;
    const alreadyOccupied = occupied.get(key) ?? 0;
    occupied.set(key, alreadyOccupied + 1);

    return {
      fonction: this.#referential.fonction(fonctionId),
      grade,
      juridiction,
      profileId: null,
      seat: alreadyOccupied ? alreadyOccupied + 1 : undefined,
    };
  }

  /* Some types of juridiction only exist on one side, such as the sections détachées overseas */
  #drawJuridiction(juridictionType: string, overseas: boolean): LolfiJuridiction {
    const side = this.#referential.juridictionsOfSide(juridictionType, overseas);
    return this.#random.pick(side.length ? side : this.#referential.juridictionsOf(juridictionType));
  }

  #drawPropositionTraits(transparence: FictitiousTransparence, propositions: number): PropositionTraits[] {
    const indexes = Array.from({ length: propositions }, (_, index) => index);
    const drawn = (count: number) => new Set(this.#random.shuffle(indexes).slice(0, count));
    const withoutAssignment = drawn(transparence.propositionsWithoutAssignment);
    const withoutBiography = drawn(transparence.propositionsWithoutBiography);
    const withoutCareerDates = drawn(transparence.propositionsWithoutCareerDates);
    const withoutEmail = drawn(transparence.propositionsWithoutEmail);
    const withLegacyGrade = drawn(transparence.propositionsWithLegacyGrade ?? 0);

    return indexes.map((index) => ({
      withLegacyGrade: withLegacyGrade.has(index),
      withoutAssignment: withoutAssignment.has(index),
      withoutBiography: withoutBiography.has(index),
      withoutCareerDates: withoutCareerDates.has(index),
      withoutEmail: withoutEmail.has(index),
    }));
  }

  #drawCandidates(transparence: FictitiousTransparence, postings: readonly Posting[]): FictitiousCandidate[] {
    const inSession = new Set<FictitiousMagistrat>();
    const propositionsCount = postings.flatMap(({ propositions }) => propositions).length;
    let inPlaceLeft = transparence.propositionsInPlace;
    const traits = this.#drawPropositionTraits(transparence, propositionsCount);

    const candidatesOf = new Map<Posting, { designated: boolean; magistrat: FictitiousMagistrat }[]>(
      postings.map((posting) => [
        posting,
        posting.propositions.map((proposition) => {
          const propositionTraits = traits.pop()!;
          const inPlace =
            inPlaceLeft > 0 &&
            !proposition.positionAdministrativeId &&
            !propositionTraits.withoutAssignment &&
            this.#canBeProposedInPlace(posting.poste);
          if (inPlace) inPlaceLeft--;
          const magistrat = this.#proposedMagistrat({
            inPlace,
            inSession,
            proposition,
            targetPoste: posting.poste,
            traits: propositionTraits,
          });
          inSession.add(magistrat);
          return { designated: true, magistrat };
        }),
      ]),
    );

    const unproposed = postings.filter(({ propositions }) => !propositions.length);
    const otherCandidatures = transparence.candidatures - propositionsCount;
    let otherMagistrats = transparence.magistrats - propositionsCount;

    for (let drawn = 0; drawn < otherCandidatures; drawn++) {
      const posting = unproposed[drawn] ?? this.#drawCrowdedPosting(postings);
      const proposedHere = new Set(
        candidatesOf
          .get(posting)!
          .filter(({ designated }) => designated)
          .map(({ magistrat }) => magistrat),
      );
      const magistrat = this.#otherCandidate({
        anotherMagistrat: otherMagistrats > 0,
        inSession,
        proposedHere,
        targetPoste: posting.poste,
      });
      if (!inSession.has(magistrat)) otherMagistrats--;
      inSession.add(magistrat);
      candidatesOf.get(posting)!.push({ designated: false, magistrat });
    }

    const posteSorts = this.#posteSorts(postings);

    return postings.flatMap((posting) =>
      this.#random.shuffle(candidatesOf.get(posting)!).map(({ designated, magistrat }, index) => ({
        ...magistrat,
        desiderataId: this.#nextWishId++,
        designated,
        posteSort: posteSorts.get(posting),
        rank: index + 1,
        targetPoste: posting.poste,
        transparenceId: this.#nextTransparenceId++,
      })),
    );
  }

  /* As in production, a few postes receive dozens of candidates and most a single one */
  #drawCrowdedPosting(postings: readonly Posting[]): Posting {
    return postings[this.#random.int(0, this.#random.int(0, postings.length - 1))]!;
  }

  /* The ministry sends the postes by descending grade, then roughly by fonction and juridiction */
  #posteSorts(postings: readonly Posting[]): ReadonlyMap<Posting, number> {
    const fonctionRanks = new Map(this.#referential.fonctions.map(({ id }, index) => [id, index]));
    const rankOf = ({ poste }: Posting) => [
      GRADES_FROM_THE_HIGHEST.indexOf(poste.grade!),
      fonctionRanks.get(poste.fonction!.id)!,
    ];
    const sorted = postings.toSorted((a, b) => {
      const [gradeA, fonctionA] = rankOf(a);
      const [gradeB, fonctionB] = rankOf(b);

      return (
        gradeA! - gradeB! ||
        fonctionA! - fonctionB! ||
        a.poste.juridiction.id.localeCompare(b.poste.juridiction.id) ||
        (a.poste.seat ?? 0) - (b.poste.seat ?? 0)
      );
    });

    return new Map(sorted.map((posting, index) => [posting, index + 1]));
  }

  #canBeProposedInPlace(targetPoste: LolfiPoste): boolean {
    return this.#inPlaceKinds(targetPoste).length > 0;
  }

  #proposedMagistrat(proposed: {
    inPlace: boolean;
    inSession: ReadonlySet<FictitiousMagistrat>;
    proposition: Posting['propositions'][number];
    targetPoste: LolfiPoste;
    traits: PropositionTraits;
  }): FictitiousMagistrat {
    const { inPlace, inSession, proposition, targetPoste, traits } = proposed;
    const targetGrade = targetPoste.grade!;
    const grade = proposition.promotion ? (LOWER_GRADE[targetGrade] ?? targetGrade) : targetGrade;
    const atFullTime = inPlace || traits.withoutAssignment;
    const positionAdministrativeId =
      proposition.positionAdministrativeId ??
      (traits.withLegacyGrade ? INTEGRATED : atFullTime ? FULL_TIME : undefined);
    const lacksSomething = Object.values(traits).some(Boolean);

    /* A magistrat drawn earlier already has an assignment, a biography, dates and a mailbox:
       only a proposition that lacks none of them can reuse one */
    const earlier =
      !inPlace &&
      !positionAdministrativeId &&
      !lacksSomething &&
      this.#random.chance(CANDIDATE_OF_AN_EARLIER_TRANSPARENCE_SHARE)
        ? this.#magistrats.filter(
            (m) =>
              !m.legacyGrade &&
              m.careerHistory &&
              m.email &&
              m.gradeDate &&
              m.poste.grade === grade &&
              m.poste.juridiction.id !== this.#referential.noAssignment.id &&
              !inSession.has(m) &&
              !this.#holds(m, targetPoste) &&
              this.#reusable(m),
          )
        : [];

    return earlier.length
      ? this.#reuse(this.#random.pick(earlier))
      : this.#newMagistrat({
          dated: !traits.withoutCareerDates,
          formation: targetPoste.fonction!.formation,
          grade,
          inPlace,
          positionAdministrativeId:
            positionAdministrativeId ?? this.#random.pickWeighted(ASSIGNED_POSITIONS_ADMINISTRATIVES),
          ...(traits.withLegacyGrade && { legacyGrade: 'II' as const }),
          targetPoste,
          traits,
        });
  }

  /* A candidate may apply twice to a poste as in production, but never one proposed on it */
  #otherCandidate(candidate: {
    anotherMagistrat: boolean;
    inSession: ReadonlySet<FictitiousMagistrat>;
    proposedHere: ReadonlySet<FictitiousMagistrat>;
    targetPoste: LolfiPoste;
  }): FictitiousMagistrat {
    const { anotherMagistrat, inSession, proposedHere, targetPoste } = candidate;
    const targetGrade = targetPoste.grade!;
    const grade = this.#random.chance(PROMOTION_SHARE)
      ? (LOWER_GRADE[targetGrade] ?? targetGrade)
      : targetGrade;
    const among = anotherMagistrat
      ? this.#random.chance(CANDIDATE_OF_AN_EARLIER_TRANSPARENCE_SHARE)
        ? this.#magistrats.filter((m) => !inSession.has(m) && this.#reusable(m))
        : []
      : [...inSession];
    const fitting = among.filter(
      (m) => m.poste.grade === grade && !proposedHere.has(m) && !this.#holds(m, targetPoste),
    );

    return fitting.length
      ? this.#reuse(this.#random.pick(fitting))
      : this.#newMagistrat({
          formation: targetPoste.fonction!.formation,
          grade,
          inPlace: false,
          targetPoste,
        });
  }

  #holds(magistrat: FictitiousMagistrat, targetPoste: LolfiPoste): boolean {
    return (
      magistrat.poste.fonction?.id === targetPoste.fonction?.id &&
      magistrat.poste.juridiction.id === targetPoste.juridiction.id
    );
  }

  #newMagistrat(magistrat: {
    age?: number;
    dated?: boolean;
    formation: LolfiFormationEnum;
    grade: LolfiGradeEnum;
    inPlace: boolean;
    legacyGrade?: LolfiLegacyGrade;
    positionAdministrativeId?: string;
    poste?: LolfiPoste;
    targetPoste?: LolfiPoste;
    traits?: PropositionTraits;
    yearsOnPoste?: number;
  }): FictitiousMagistrat {
    const { age, dated, formation, grade, inPlace, legacyGrade, targetPoste, traits, yearsOnPoste } =
      magistrat;
    const positionAdministrative = this.#referential.positionAdministrative(
      magistrat.positionAdministrativeId ?? this.#random.pickWeighted(POSITIONS_ADMINISTRATIVES),
    );
    const poste =
      magistrat.poste ??
      this.#drawCurrentPoste({
        formation,
        grade,
        inPlace,
        positionAdministrativeId: positionAdministrative.id,
        targetPoste,
        withoutAssignment: !!traits?.withoutAssignment,
      });
    const identity = drawMagistratIdentity(this.#random);
    const career = drawMagistratCareer(this.#random, this.#referential, {
      age,
      civilite: identity.civilite,
      dated,
      grade,
      positionAdministrative,
      poste,
      yearsOnPoste,
    });
    const drawn: FictitiousMagistrat = {
      ...identity,
      ...career,
      careerHistory: traits?.withoutBiography ? undefined : career.careerHistory,
      email: traits?.withoutEmail ? null : identity.email,
      id: this.#nextMagistratId++,
      positionAdministrative: positionAdministrative.id,
      ...(legacyGrade && { legacyGrade }),
      poste,
    };

    this.#magistrats.push(drawn);
    return drawn;
  }

  #inPlaceKinds(targetPoste: LolfiPoste) {
    const { fonction: targetFonction, juridiction } = targetPoste;

    return this.#referential
      .posteKindsOfJuridictionType(juridiction.juridictionType!)
      .filter(
        (kind) =>
          !watchedPosteOf(kind) &&
          kind.fonctionId !== targetFonction?.id &&
          this.#referential.fonction(kind.fonctionId).formation === targetFonction?.formation,
      );
  }

  #drawCurrentPoste(magistrat: {
    formation: LolfiFormationEnum;
    grade: LolfiGradeEnum;
    inPlace: boolean;
    positionAdministrativeId: string;
    targetPoste?: LolfiPoste;
    withoutAssignment: boolean;
  }): LolfiPoste {
    const { grade, inPlace, positionAdministrativeId, targetPoste, withoutAssignment } = magistrat;
    if (positionAdministrativeId === DETACHED) return { grade, juridiction: this.#referential.detachment };
    if (withoutAssignment || NOT_ASSIGNED.includes(positionAdministrativeId)) {
      return { grade, juridiction: this.#referential.noAssignment };
    }

    if (inPlace) {
      const kinds = this.#inPlaceKinds(targetPoste!);
      const sameGrade = kinds.filter((kind) => kind.grade === grade);
      const kind = this.#random.pickWeighted(
        new Map((sameGrade.length ? sameGrade : kinds).map((k) => [k, k.count])),
      );
      return this.#heldPoste(kind.fonctionId, grade, targetPoste!.juridiction);
    }

    const otherFormation = magistrat.formation === 'PARQUET' ? 'SIEGE' : 'PARQUET';
    const formation = this.#random.chance(SAME_FORMATION_SHARE) ? magistrat.formation : otherFormation;
    /* The transparence alone decides who is overseas: kinds of juridiction that only exist there are excluded */
    const metropolitan = (kinds: ReadonlyMap<PosteKind, number>) =>
      new Map(
        [...kinds].filter(
          ([kind]) => this.#referential.juridictionsOfSide(kind.juridictionType, false).length > 0,
        ),
      );
    const heldKinds = (filter: { formation: LolfiFormationEnum; grade?: LolfiGradeEnum }) =>
      metropolitan(
        new Map(
          [...this.#referential.posteKindsWeightedByMagistrats(filter)].filter(
            ([kind]) => !watchedPosteOf(kind),
          ),
        ),
      );
    const sameGradeKinds = heldKinds({ formation, grade });
    const kind = this.#random.pickWeighted(sameGradeKinds.size ? sameGradeKinds : heldKinds({ formation }));

    const juridiction = this.#drawJuridiction(kind.juridictionType, false);
    const holdsTheTarget =
      kind.fonctionId === targetPoste?.fonction?.id && juridiction.id === targetPoste?.juridiction.id;
    if (holdsTheTarget) return this.#drawCurrentPoste(magistrat);

    return this.#heldPoste(kind.fonctionId, grade, juridiction);
  }

  #heldPoste(fonctionId: string, grade: LolfiGradeEnum, juridiction: LolfiJuridiction): LolfiPoste {
    return { fonction: this.#referential.fonction(fonctionId), grade, juridiction };
  }
}
