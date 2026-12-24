import { Prisma, PrismaDocVersionStatusEnum } from '../../../../generated/prisma/client';
import { prismaGenderEnumToGenderEnum } from '../../../shared/mappers/gender-enum.mapper';
import { OfficialReportPresidentDeSeance } from '../domain/official-report-president-de-seance';
import { OfficialReportSecretaireDeSeance } from '../domain/official-report-secretaire-de-seance';

export const RECORDED_SIGNATORIES = {
  presidentDeSeanceFirstName: true,
  presidentDeSeanceFonctionAuCsm: true,
  presidentDeSeanceGender: true,
  presidentDeSeanceId: true,
  presidentDeSeanceLastName: true,
  presidentDeSeanceTitre: true,
  secretaireDeSeanceFirstName: true,
  secretaireDeSeanceFonctionAuCsm: true,
  secretaireDeSeanceGender: true,
  secretaireDeSeanceId: true,
  secretaireDeSeanceLastName: true,
  secretaireDeSeanceTitre: true,
} as const satisfies Prisma.OfficialReportVersionSelect;

/**
 * the name the document prints its président de séance under: their account's for a draft, the one recorded by the
 * validation for a validated report. The copy also stands in for a deleted account.
 */
export function printedPresidentDeSeanceName(version: {
  presidentDeSeance: { firstName: string; lastName: string } | null;
  presidentDeSeanceFirstName: string;
  presidentDeSeanceLastName: string;
  status: PrismaDocVersionStatusEnum;
}): { firstName: string; lastName: string } {
  const recorded = {
    firstName: version.presidentDeSeanceFirstName,
    lastName: version.presidentDeSeanceLastName,
  };
  return version.status === 'VALIDATED' ? recorded : (version.presidentDeSeance ?? recorded);
}

/** the président de séance and the secrétaire de séance as the version copied them */
export function recordedSignatories(
  version: Prisma.OfficialReportVersionGetPayload<{ select: typeof RECORDED_SIGNATORIES }>,
): {
  presidentDeSeance: OfficialReportPresidentDeSeance;
  secretaireDeSeance: OfficialReportSecretaireDeSeance;
} {
  return {
    presidentDeSeance: OfficialReportPresidentDeSeance.recorded({
      firstName: version.presidentDeSeanceFirstName,
      fonctionAuCsm: version.presidentDeSeanceFonctionAuCsm,
      gender: prismaGenderEnumToGenderEnum(version.presidentDeSeanceGender),
      id: version.presidentDeSeanceId,
      lastName: version.presidentDeSeanceLastName,
      titre: version.presidentDeSeanceTitre,
    }),
    secretaireDeSeance: OfficialReportSecretaireDeSeance.recorded({
      firstName: version.secretaireDeSeanceFirstName,
      fonctionAuCsm: version.secretaireDeSeanceFonctionAuCsm,
      gender: prismaGenderEnumToGenderEnum(version.secretaireDeSeanceGender),
      id: version.secretaireDeSeanceId,
      lastName: version.secretaireDeSeanceLastName,
      titre: version.secretaireDeSeanceTitre,
    }),
  };
}
