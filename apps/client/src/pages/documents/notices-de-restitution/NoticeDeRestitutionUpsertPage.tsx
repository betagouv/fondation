import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import Stepper from '@codegouvfr/react-dsfr/Stepper';
import clsx from 'clsx';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Navigate, useParams } from 'react-router';

import { NoticeDeRestitutionBreadcrumb } from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionBreadcrumb';
import { NoticeDeRestitutionMetadataStep } from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionMetadataStep';
import { NoticeDeRestitutionOrdreDuJourCommentsStep } from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionOrdreDuJourCommentsStep';
import { useNoticeDeRestitution } from '@/features/documents/context/notice-de-restitution.context';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useNoticeDeRestitutionMetadataQuery } from '@queries/ordre-du-jour.queries';

const STEP_TITLES = {
  METADATA: defineMessage({ defaultMessage: 'Données de la notice' }),
  ORDRE_DU_JOUR_COMMENTS: defineMessage({ defaultMessage: 'Commentaires sur les ordres du jour' }),
};

export function NoticeDeRestitutionUpsertPage() {
  const { formatMessage } = useIntl();
  const { noticeDeRestitutionId } = useParams<{ noticeDeRestitutionId: string }>();
  const { isFetching, state } = useNoticeDeRestitution();
  const { data: metadata } = useNoticeDeRestitutionMetadataQuery({
    noticeDeRestitutionId: noticeDeRestitutionId,
  });

  const stepIndex = state.step === 'METADATA' ? 1 : 2;
  const nextTitle = state.step === 'METADATA' ? formatMessage(STEP_TITLES.ORDRE_DU_JOUR_COMMENTS) : undefined;

  if (metadata && !metadata.canEdit) {
    return (
      <Navigate
        replace
        to={generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_PREVIEW, {
          noticeDeRestitutionId: noticeDeRestitutionId!,
        })}
      />
    );
  }

  return (
    <div className="fr-container fr-pt-8v fr-pb-4v">
      <NoticeDeRestitutionBreadcrumb />

      {isFetching ? (
        <p
          className={clsx(
            cx('ri-loader-4-line'),
            'text-center before:mr-1 before:animate-spin before:content-[""]',
          )}
        >
          <FormattedMessage defaultMessage={'Chargement...'} />
        </p>
      ) : (
        <>
          <Stepper
            currentStep={stepIndex}
            nextTitle={nextTitle}
            stepCount={2}
            title={formatMessage(STEP_TITLES[state.step])}
          />
          <NoticeDeRestitutionMetadataStep className={clsx({ hidden: state.step !== 'METADATA' })} />
          <NoticeDeRestitutionOrdreDuJourCommentsStep
            className={clsx({ hidden: state.step !== 'ORDRE_DU_JOUR_COMMENTS' })}
          />
        </>
      )}
    </div>
  );
}
