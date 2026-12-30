import type React from 'react';
import { FormattedMessage } from 'react-intl';

import { FormattedBirthDate, FormattedPosteDuration } from '@/i18n/components';
import { BiographyList } from '@/shared/components/biography-list';
import { MissingEvaluationNotice } from '@/shared/components/missing-evaluation-notice';
import type { GradeEnum } from '@/shared/enums/grade.enum';
import { DetailsCard } from '@/shared/ui/details';
import type { PlainDateOnly } from '@/utils/date-only.util';
import { gradeAndPosteLabel } from '@/utils/poste.utils';

export type RapportMagistrat = {
  biography: string | null;
  birthDate: PlainDateOnly | null;
  currentPoste: string | null;
  grade: GradeEnum | null;
  missingEvaluation: boolean;
  posteStartDate: PlainDateOnly | null;
  rank: string | null;
  targetedGrade: GradeEnum | null;
  targetedPoste: string | null;
};

export function RapportMagistratCard({ rapport }: { rapport: RapportMagistrat }) {
  const currentPoste = gradeAndPosteLabel(rapport.grade, rapport.currentPoste);
  const targetedPoste = gradeAndPosteLabel(rapport.targetedGrade, rapport.targetedPoste);

  return (
    <DetailsCard>
      {rapport.missingEvaluation && <MissingEvaluationNotice />}
      <h2 className="fr-h6">
        <FormattedMessage defaultMessage="Informations professionnelles" />
      </h2>
      <InfoList>
        <InfoItem label={<FormattedMessage defaultMessage="Date de naissance" />}>
          {rapport.birthDate ? <FormattedBirthDate value={rapport.birthDate} /> : '-'}
        </InfoItem>
        <InfoItem label={<FormattedMessage defaultMessage="Poste actuel" />}>{currentPoste || '-'}</InfoItem>
        <InfoItem label={<FormattedMessage defaultMessage="Durée sur le poste" />}>
          {rapport.posteStartDate ? <FormattedPosteDuration value={rapport.posteStartDate} /> : '-'}
        </InfoItem>
        <InfoItem label={<FormattedMessage defaultMessage="Poste cible" />}>{targetedPoste || '-'}</InfoItem>
        <InfoItem label={<FormattedMessage defaultMessage="Rang" />}>
          {rapport.rank ? rapport.rank.replace(/^\(|\)$/g, '') : '-'}
        </InfoItem>
      </InfoList>

      <h2 className="fr-h6 fr-mt-8v">
        <FormattedMessage defaultMessage="Biographie" />
      </h2>
      {rapport.biography ? (
        <BiographyList biography={rapport.biography} />
      ) : (
        <p className="fr-mb-0">
          <FormattedMessage defaultMessage="Aucune biographie" />
        </p>
      )}
    </DetailsCard>
  );
}

function InfoList(props: { children: React.ReactNode }) {
  return <dl className="m-0 flex flex-col gap-2 p-0">{props.children}</dl>;
}

function InfoItem(props: { children: React.ReactNode; label: React.ReactNode }) {
  return (
    <div className="leading-relaxed">
      <dt className="inline p-0 font-bold whitespace-nowrap">{props.label}</dt>{' '}
      <dd className="m-0 inline p-0">{props.children}</dd>
    </div>
  );
}
