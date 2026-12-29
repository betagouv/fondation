import { unaccent } from '../../../utils/unaccent';

// LOLFI codes of the positions the CSM hears before deciding, whatever the juridiction:
// the deputies of the national prosecutor's offices have their own function code (PRA F, PRATA, PRACOADJ)
const AUDITIONED_FUNCTIONS = new Set([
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
const AUDITIONED_POSITIONS = [
  { functionId: '1AG', juridictionId: 'CC  PARIS' },
  { functionId: '1VP', juridictionId: 'TJ  PARIS' },
  { functionId: 'AG', juridictionId: 'CC  PARIS' },
  { functionId: 'AG SE', juridictionId: 'CC  PARIS' },
  { functionId: 'AGR', juridictionId: 'CC  PARIS' },
  { functionId: 'PRA', juridictionId: 'TJ  PARIS' },
];
const AUDITIONED_JURIDICTION_TYPES = [{ functionId: '1AG', juridictionType: 'CA' }];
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

type AuditionedPosition = {
  detectedJuridictionId: string | null;
  detectedJuridictionType: string | null;
  detectedTargetedFunctionId: string | null;
  targetedPosition: string | null;
};

export function isAuditionExpected(file: AuditionedPosition): boolean {
  if (file.detectedTargetedFunctionId && AUDITIONED_FUNCTIONS.has(file.detectedTargetedFunctionId)) {
    return true;
  }

  const matchesAuditionedPosition = AUDITIONED_POSITIONS.some(
    (position) =>
      position.functionId === file.detectedTargetedFunctionId &&
      position.juridictionId === file.detectedJuridictionId,
  );
  if (matchesAuditionedPosition) return true;

  const matchesAuditionedJuridictionType = AUDITIONED_JURIDICTION_TYPES.some(
    (position) =>
      position.functionId === file.detectedTargetedFunctionId &&
      position.juridictionType === file.detectedJuridictionType,
  );
  if (matchesAuditionedJuridictionType) return true;

  const label = unaccent(file.targetedPosition ?? '').toLowerCase();
  return !!label && AUDITIONED_LEGACY_LABELS.some((legacyLabel) => label.startsWith(legacyLabel));
}

export const AUDITION_REQUIREMENTS = ['POSITION', 'SECRETARIAT'] as const;
export type AuditionRequirement = (typeof AUDITION_REQUIREMENTS)[number];

// the secretariat may add an audition the position does not require
export function auditionRequirementOf(
  file: AuditionedPosition & { auditionRequested: boolean | null },
): AuditionRequirement | null {
  if (isAuditionExpected(file)) return 'POSITION';

  return file.auditionRequested ? 'SECRETARIAT' : null;
}

export function isAuditionRequired(
  file: AuditionedPosition & { auditionRequested: boolean | null },
): boolean {
  return auditionRequirementOf(file) !== null;
}

const AUDITIONED_RAPPORTEURS = 2;

// a public prosecutor gets two rapporteurs at Paris only, the national prosecutors having their own function code
function hasSingleRapporteur(file: AuditionedPosition): boolean {
  const { detectedJuridictionId: juridictionId, detectedTargetedFunctionId: functionId } = file;

  return (
    (functionId === 'AGR' && juridictionId === 'CC  PARIS') ||
    (functionId === 'PR' && juridictionId !== 'TJ  PARIS')
  );
}

/**
 * Follows the position only: requesting or dismissing an audition leaves the expected rapporteurs unchanged.
 * @see https://www.notion.so/2-Proposer-automatiquement-deux-rapporteurs-sur-certains-postes-26aa2ff25f1581848cc0eef5a4d77252
 */
export function expectedRapporteursCount(file: AuditionedPosition): number | null {
  return isAuditionExpected(file) && !hasSingleRapporteur(file) ? AUDITIONED_RAPPORTEURS : null;
}
