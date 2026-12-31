import Stepper from '@codegouvfr/react-dsfr/Stepper';
import clsx from 'clsx';
import { useState, type MouseEvent } from 'react';
import { FormattedMessage } from 'react-intl';
import { generatePath, Link, useLocation, useNavigate } from 'react-router';

import { OrdreDuJourMetadataStep } from '@/features/documents/components/ordre-du-jour/OrdreDuJourMetadataStep';
import { OrdreDuJourPropositionsStep } from '@/features/documents/components/ordre-du-jour/OrdreDuJourPropositionsStep';
import { OrdreDuJourWorkScreen } from '@/features/documents/components/ordre-du-jour/OrdreDuJourWorkScreen';
import { useOrdreDuJour } from '@/features/documents/context/OrdreDuJourContext';
import { OrdreDuJourProvider } from '@/features/documents/context/OrdreDuJourProvider';
import { useScrollToTop } from '@/shared/hooks/useScrollToTop';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

function OrdreDuJourContent() {
  const { error, session, step } = useOrdreDuJour();
  const navigate = useNavigate();
  const { key: locationKey } = useLocation();
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

  useScrollToTop(String(step.index));

  const isSelectingPropositions = step.index === 2;

  const goBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (locationKey === 'default') return;

    event.preventDefault();
    navigate(-1);
  };

  return (
    <OrdreDuJourWorkScreen
      actionsRef={setActionsSlot}
      backLink={
        <Link
          className="fr-link fr-link--icon-left fr-icon-arrow-left-line"
          onClick={goBack}
          to={generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID, { sessionId: session.id })}
        >
          <FormattedMessage defaultMessage="Quitter" />
        </Link>
      }
      error={error}
      title={
        <div className="w-full md:w-1/2 [&_.fr-stepper]:mb-0">
          <Stepper currentStep={step.index} stepCount={2} title={step.title} />
        </div>
      }
    >
      <OrdreDuJourMetadataStep
        actionsSlot={isSelectingPropositions ? null : actionsSlot}
        className={clsx({ hidden: isSelectingPropositions })}
      />
      <OrdreDuJourPropositionsStep
        actionsSlot={isSelectingPropositions ? actionsSlot : null}
        className={clsx({ hidden: !isSelectingPropositions })}
        scrollsWithPage
      />
    </OrdreDuJourWorkScreen>
  );
}

export function CreateOrdreDuJourPage() {
  return (
    <OrdreDuJourProvider>
      <OrdreDuJourContent />
    </OrdreDuJourProvider>
  );
}
