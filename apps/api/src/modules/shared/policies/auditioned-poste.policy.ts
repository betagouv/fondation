import { unaccent } from '../../../utils/unaccent';

// LOLFI codes of the postes the CSM hears before deciding, whatever the juridiction:
// the deputies of the national prosecutor's offices have their own fonction code (PRA F, PRATA, PRACOADJ)
const AUDITIONED_FONCTIONS = new Set([
  '1PC',
  'IG-CIGJ',
  'IGJ',
  'IGSJ',
  'PG',
  'PR',
  'PR F',
  'PRA F',
  'PRACO',
  'PRACOADJ',
  'PRAT',
  'PRATA',
]);
// beware the padding of LOLFI juridiction codes: two spaces in "CC  PARIS" and "TJ  PARIS"
const AUDITIONED_POSTES = [
  { fonctionId: '1AG', juridictionId: 'CC  PARIS' },
  { fonctionId: '1VP', juridictionId: 'TJ  PARIS' },
  { fonctionId: 'AG', juridictionId: 'CC  PARIS' },
  { fonctionId: 'AG SE', juridictionId: 'CC  PARIS' },
  { fonctionId: 'AGR', juridictionId: 'CC  PARIS' },
  { fonctionId: 'PRA', juridictionId: 'TJ  PARIS' },
];
const AUDITIONED_JURIDICTION_TYPES = [{ fonctionId: '1AG', juridictionType: 'CA' }];
const AUDITIONED_LEGACY_LABELS = [
  'procureur general',
  'premier avocat general pres la cour de cassation',
  'avocat general pres la cour de cassation',
  'procureur pres la cour de cassation',
  'procureur national anti-terroriste',
  'procureur national financier',
  'premier president de chambre',
  'avocat general cc  paris',
  'premier avocat general cc  paris',
];

type AuditionedPoste = {
  detectedJuridictionId: string | null;
  detectedJuridictionType: string | null;
  detectedTargetedFonctionId: string | null;
  targetedPoste: string | null;
};

export function isAuditionExpected(file: AuditionedPoste): boolean {
  if (file.detectedTargetedFonctionId && AUDITIONED_FONCTIONS.has(file.detectedTargetedFonctionId)) {
    return true;
  }

  const matchesAuditionedPoste = AUDITIONED_POSTES.some(
    (poste) =>
      poste.fonctionId === file.detectedTargetedFonctionId &&
      poste.juridictionId === file.detectedJuridictionId,
  );
  if (matchesAuditionedPoste) return true;

  const matchesAuditionedJuridictionType = AUDITIONED_JURIDICTION_TYPES.some(
    (poste) =>
      poste.fonctionId === file.detectedTargetedFonctionId &&
      poste.juridictionType === file.detectedJuridictionType,
  );
  if (matchesAuditionedJuridictionType) return true;

  const label = unaccent(file.targetedPoste ?? '').toLowerCase();
  return !!label && AUDITIONED_LEGACY_LABELS.some((legacyLabel) => label.startsWith(legacyLabel));
}

export const AUDITION_REQUIREMENTS = ['POSTE', 'SECRETARIAT'] as const;
export type AuditionRequirement = (typeof AUDITION_REQUIREMENTS)[number];

// the secretariat may add an audition the poste does not require
export function auditionRequirementOf(
  file: AuditionedPoste & { auditionRequested: boolean | null },
): AuditionRequirement | null {
  if (isAuditionExpected(file)) return 'POSTE';

  return file.auditionRequested ? 'SECRETARIAT' : null;
}

export function isAuditionRequired(file: AuditionedPoste & { auditionRequested: boolean | null }): boolean {
  return auditionRequirementOf(file) !== null;
}

const AUDITIONED_RAPPORTEURS = 2;

// a public prosecutor gets two rapporteurs at Paris only, the national prosecutors having their own fonction code
function hasSingleRapporteur(file: AuditionedPoste): boolean {
  const { detectedJuridictionId: juridictionId, detectedTargetedFonctionId: fonctionId } = file;

  return (
    (fonctionId === 'AGR' && juridictionId === 'CC  PARIS') ||
    (fonctionId === 'PR' && juridictionId !== 'TJ  PARIS')
  );
}

/**
 * Follows the poste only: requesting or dismissing an audition leaves the expected rapporteurs unchanged.
 * @see https://www.notion.so/2-Proposer-automatiquement-deux-rapporteurs-sur-certains-postes-26aa2ff25f1581848cc0eef5a4d77252
 */
export function expectedRapporteursCount(file: AuditionedPoste): number | null {
  return isAuditionExpected(file) && !hasSingleRapporteur(file) ? AUDITIONED_RAPPORTEURS : null;
}
