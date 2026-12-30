import { FormattedMessage } from 'react-intl';

import { useSynthese } from '@/features/synthese/context/SyntheseContext';
import { FormattedPositionDuration } from '@/i18n/components';
import { BiographyList } from '@/shared/components/biography-list';
import { IdentityList } from '@/shared/components/identity-list';
import { MissingEvaluationNotice } from '@/shared/components/missing-evaluation-notice';
import { DetailsCard } from '@/shared/ui/details';

export function SyntheseIdentityCard() {
  const { synthese } = useSynthese();

  return (
    <DetailsCard>
      {synthese.missingEvaluation && <MissingEvaluationNotice />}
      <h2 className="fr-h6">
        <FormattedMessage defaultMessage="Informations professionnelles" />
      </h2>
      <IdentityList
        birthDate={synthese.birthDate}
        currentPosition={synthese.position}
        grade={synthese.grade}
        positionDuration={
          synthese.lastPositionDate && <FormattedPositionDuration value={synthese.lastPositionDate} />
        }
        rank={synthese.rank}
        targetedGrade={synthese.targetedGrade}
        targetedPosition={synthese.targetedPosition}
      />

      <h2 className="fr-h6 fr-mt-8v">
        <FormattedMessage defaultMessage="Biographie" />
      </h2>
      {synthese.biography ? (
        <BiographyList biography={synthese.biography} />
      ) : (
        <p className="fr-mb-0">
          <FormattedMessage defaultMessage="Aucune biographie" />
        </p>
      )}
    </DetailsCard>
  );
}
