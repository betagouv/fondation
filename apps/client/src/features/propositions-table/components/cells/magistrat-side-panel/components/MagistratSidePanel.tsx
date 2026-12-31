import Button from '@codegouvfr/react-dsfr/Button';
import { useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import { SIDE_PANEL_ID, useSidePanel } from '../context/side-panel.context';
import { SidePanel } from '@/shared/ui/side-panel';

import { MagistratSidePanelContent } from './MagistratSidePanelContent';

export function MagistratSidePanel(props: { sessionId: string }) {
  const { activeProposition, close, hasNext, hasPrevious, isLeaveBlocked, isOpen, next, previous } =
    useSidePanel();

  const lastProposition = useRef(activeProposition);
  if (activeProposition) lastProposition.current = activeProposition;
  const propositionToRender = activeProposition ?? lastProposition.current;

  return (
    <SidePanel
      ariaLabel={propositionToRender?.content.nomMagistrat}
      disableClose={isLeaveBlocked}
      header={
        <>
          <Button
            disabled={isLeaveBlocked || !hasPrevious}
            iconId="fr-icon-arrow-left-s-line"
            iconPosition="left"
            onClick={previous}
            priority="tertiary no outline"
            size="small"
          >
            <FormattedMessage defaultMessage="Précédent" />
          </Button>
          <Button
            disabled={isLeaveBlocked || !hasNext}
            iconId="fr-icon-arrow-right-s-line"
            iconPosition="right"
            onClick={next}
            priority="tertiary no outline"
            size="small"
          >
            <FormattedMessage defaultMessage="Suivant" />
          </Button>
        </>
      }
      id={SIDE_PANEL_ID}
      onClose={close}
      open={isOpen}
    >
      {propositionToRender && (
        <MagistratSidePanelContent proposition={propositionToRender} sessionId={props.sessionId} />
      )}
    </SidePanel>
  );
}
