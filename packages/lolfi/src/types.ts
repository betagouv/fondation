export const LolfiGradeEnum = { G1: 'G1', G2: 'G2', G3: 'G3', G3sup: 'G3sup' } as const;
export type LolfiGradeEnum = (typeof LolfiGradeEnum)[keyof typeof LolfiGradeEnum];

export const LolfiFormationEnum = { PARQUET: 'PARQUET', SIEGE: 'SIEGE' } as const;
export type LolfiFormationEnum = (typeof LolfiFormationEnum)[keyof typeof LolfiFormationEnum];

/* The codes before the reform of 2025-12-01, which a few magistrats still bear */
export const LOLFI_LEGACY_GRADES = ['I', 'II', 'MH'] as const;
export type LolfiLegacyGrade = (typeof LOLFI_LEGACY_GRADES)[number];

export type LolfiPositionAdministrative = { id: string; label: string; rate: number };

export type LolfiJuridictionType = { id: string; label: string };

export type LolfiJuridiction = {
  /* LolfiJuridiction.id */
  arrondissement?: string;
  city?: string;
  id: string;
  juridictionType?: string;
  label?: string;
  postalCode?: string;
  /* LolfiJuridiction.id */
  ressort?: string;
};

export type LolfiFonction = {
  addition?: string;
  formation: LolfiFormationEnum;
  id: string;
  label: string;
  labelOneFemale?: string;
  labelOneMale?: string;
};

export type LolfiPoste = {
  /* LOLFI attaches no fonction to a detachment nor to an absence of assignment */
  fonction?: LolfiFonction;
  grade?: LolfiGradeEnum;
  juridiction: LolfiJuridiction;
  profile?: string;
  profileId?: string | null;
  /* LOLFI gives each poste its own number: tells apart two postes identical in everything else */
  seat?: number;
};

/* Dates are written as LOLFI does: dd/MM/yyyy */
export type LolfiCandidate = {
  birthDate?: string;
  careerHistory?: string;
  civilite?: 'M.' | 'MME';
  /* Left undefined, the generator numbers the wish. null leaves it out of DESIDERATA.xml */
  desiderataId?: number | null;
  designated?: boolean;
  /* Left undefined, the generator draws one. null means the magistrat has no mailbox */
  email?: string | null;
  firstName: string;
  gradeDate?: string;
  id?: number;
  installationDate?: string;
  lastName: string;
  legacyGrade?: LolfiLegacyGrade;
  maritalStatus?: string | null;
  marriedName?: string;
  nominationDate?: string;
  phone?: string;
  positionAdministrative?: string;
  poste: LolfiPoste;
  /* The order of the ministry, which sets the numbers of the dossiers */
  posteSort?: number;
  rank?: number;
  targetPoste: LolfiPoste;
  /* A magistrat may apply several times: id then identifies the magistrat, and this each candidature */
  transparenceId?: number;
  usedName?: string;
};

export type LolfiMagistrat = Omit<
  LolfiCandidate,
  'desiderataId' | 'designated' | 'id' | 'posteSort' | 'rank' | 'targetPoste' | 'transparenceId'
> & { id: number };

export type LolfiArchiveContent = {
  /* Left out of MAGISTRATS.xml: an import makes inactive the magistrats it no longer holds */
  absentMagistratIds?: readonly number[];
  fonctions?: readonly LolfiFonction[];
  juridictions?: readonly LolfiJuridiction[];
  juridictionTypes?: readonly LolfiJuridictionType[];
  /* LOLFI sends the whole corps, including the magistrats candidate to nothing */
  magistrats?: readonly LolfiMagistrat[];
  /* LOLFI sends its whole referential, not only what the candidates use */
  positionsAdministratives?: readonly LolfiPositionAdministrative[];

  sessions: {
    candidates: LolfiCandidate[];
    createdAt: string;
    id?: number;
    /* written as is, whereas a name gets the session id appended to stay unique across tests */
    label?: string;
    name?: string;
  }[];
};
