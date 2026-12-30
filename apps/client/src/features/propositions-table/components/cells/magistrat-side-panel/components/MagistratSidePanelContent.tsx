import { useAuditionExpectation } from '../hooks/use-audition-expectation/use-audition-expectation.hook';
import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { Observations } from '@/features/observations/components/observations-section/Observations';
import { SyntheseSection } from '@/features/synthese/components/synthese-section/SyntheseSection';
import { Attachments } from '@/features/transparence/components/proposition-attachments/Attachments';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { AuditionBanner } from './audition-date/AuditionBanner';
import { AuditionDate } from './audition-date/AuditionDate';
import { Biography } from './biography/Biography';
import { CareerInfo } from './career-info/CareerInfo';
import { FrozenPropositionBanner } from './frozen-proposition/FrozenPropositionBanner';
import { Header } from './header/Header';
import { IssueSection } from './issue/IssueSection';
import { MembreMemo } from './membre-memo/MembreMemo';
import { MissingEvaluation } from './missing-evaluation/MissingEvaluation';
import { SgComment } from './sg-comment/SgComment';

export function MagistratSidePanelContent(props: { proposition: SessionProposition; sessionId: string }) {
  const { proposition, sessionId } = props;
  const { historique } = proposition.content;
  const { auditionMissing } = useAuditionExpectation(proposition);
  const isSgContext = useIsSgNavigation();
  const auditionEditable = isSgContext && proposition.canScheduleAudition;
  const { lockedReason } = proposition.content;

  return (
    <div className="flex flex-col gap-10 pb-10">
      <Header key={proposition.id} proposition={proposition} sessionId={sessionId} />
      <div className="-mt-10 *:border-t *:border-(--border-open-blue-france)">
        {lockedReason && <FrozenPropositionBanner lockedReason={lockedReason} />}
        <AuditionBanner
          auditionDate={proposition.auditionDate}
          auditionMissing={auditionMissing}
          auditionRequirement={proposition.auditionRequirement}
          auditionTime={proposition.auditionTime}
          editable={auditionEditable}
        />
        <MissingEvaluation
          editable={isSgContext}
          key={`${proposition.id}-missing-evaluation`}
          proposition={proposition}
          sessionId={sessionId}
        />
      </div>
      <IssueSection key={`${proposition.id}-issue`} proposition={proposition} />
      <CareerInfo content={proposition.content} />
      <Biography historique={historique} />
      <Observations
        magistratName={proposition.content.nomMagistrat}
        observantsAnnonces={proposition.content.observantsAnnonces ?? null}
        propositionId={proposition.id}
        sessionId={sessionId}
      />
      <SgComment
        initialComment={proposition.comment}
        key={`${proposition.id}-comment`}
        lastChange={proposition.commentLastChange}
        propositionId={proposition.id}
      />
      <Attachments
        key={`${proposition.id}-attachments`}
        propositionId={proposition.id}
        sessionId={sessionId}
      />
      <SyntheseSection
        canRead={!!proposition.synthese?.canRead}
        hasSynthese={!!proposition.synthese}
        propositionId={proposition.id}
        sessionId={sessionId}
        visibility={proposition.synthese?.visibility ?? null}
        withOpenLink
      />
      {isSgContext && (
        <AuditionDate
          editable={auditionEditable}
          key={`${proposition.id}-audition`}
          proposition={proposition}
        />
      )}
      <MembreMemo
        key={`${proposition.id}-memo`}
        memo={proposition.memo}
        propositionId={proposition.id}
        sessionId={sessionId}
      />
    </div>
  );
}
