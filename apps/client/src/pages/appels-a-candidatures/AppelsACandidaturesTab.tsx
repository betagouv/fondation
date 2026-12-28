import { useOutletContext } from 'react-router';

import { AppelsACandidaturesTable } from '@/features/appels-a-candidatures/components/AppelsACandidaturesTable';
import { UnrecognisedMagistratEmailsTable } from '@/features/magistrats/components/UnrecognisedMagistratEmailsTable';
import type { AppelsACandidaturesPeriod } from '@queries/appels-a-candidatures.queries';

import type { AppelsACandidaturesOutletContext } from './appels-a-candidatures-outlet-context.type';

function AppelsACandidaturesTab(props: { period: AppelsACandidaturesPeriod }) {
  const { filtersSlot } = useOutletContext<AppelsACandidaturesOutletContext>();

  return <AppelsACandidaturesTable filtersSlot={filtersSlot} period={props.period} />;
}

export function OngoingAppelsACandidaturesTab() {
  return <AppelsACandidaturesTab period="ONGOING" />;
}

export function PastAppelsACandidaturesTab() {
  return <AppelsACandidaturesTab period="PAST" />;
}

export function UnrecognisedEmailsAppelsACandidaturesTab() {
  return <UnrecognisedMagistratEmailsTable />;
}
