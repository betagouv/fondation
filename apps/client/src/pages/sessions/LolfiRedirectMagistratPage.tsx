import Alert from '@codegouvfr/react-dsfr/Alert';
import ButtonsGroup from '@codegouvfr/react-dsfr/ButtonsGroup';
import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import Compass from '@codegouvfr/react-dsfr/picto/Compass';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { ErrorPageLayout } from '@/shared/ui/error-page';
import { useLolfiMagistratUrlQuery } from '@queries/sessions.queries';

function useCountdown(time = 5_000) {
  const [remainingSeconds, setRemainingSeconds] = useState(time / 1_000);
  const [isEnded, setIsEnded] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setRemainingSeconds((s) => {
        const next = s - 1;
        if (next <= 0) {
          setIsEnded(true);
          clearInterval(interval);
        }
        return next;
      });
    }, 1_000);

    return () => clearInterval(interval);
  }, [time, setRemainingSeconds]);

  return { isEnded, remainingSeconds };
}

function LolfiRedirectMagistratInner() {
  const { sessionId, propositionId } = useParams();
  const [searchParams] = useSearchParams();
  const { data, error } = useLolfiMagistratUrlQuery({
    propositionId: propositionId!,
    sessionId: sessionId!,
  });

  const magistratName = useMemo(() => searchParams.get('name') ?? null, [searchParams]);
  const closeWindow = useCallback(() => {
    window.close();
  }, []);

  const { remainingSeconds, isEnded } = useCountdown(3_000);

  if (isEnded && !error && data?.url) {
    window.location.href = data.url;
  }

  return (
    <ErrorPageLayout pictogram={Compass}>
      <h1>{error ? 'Impossible de vous rediriger' : 'Redirection en cours...'}</h1>
      {error ? (
        <>
          <Alert
            severity="error"
            title="Nous n'avons pas trouvé l'identifiant LOLFI de ce magistrat"
            description="Nous nous excusons pour la gêne occasionnée."
          />
          <ButtonsGroup
            className="fr-mt-2v"
            inlineLayoutWhen="md and up"
            buttons={[{ children: 'Revenir au contenu', onClick: closeWindow, priority: 'primary' }]}
          />
        </>
      ) : (
        <p className={cx('fr-text--lead', 'fr-mb-6v')}>
          {magistratName
            ? `Nous vous redirigerons vers la page LOLFI de ${magistratName} dans ${remainingSeconds} ${remainingSeconds > 1 ? 'secondes' : 'seconde'}`
            : `Nous vous redirigerons vers la page LOLFI du magistrat dans ${remainingSeconds} ${remainingSeconds > 1 ? 'secondes' : 'seconde'}`}
        </p>
      )}
    </ErrorPageLayout>
  );
}

export function LolfiRedirectMagistrat() {
  return <LolfiRedirectMagistratInner />;
}
