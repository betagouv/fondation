import { useOutletContext } from 'react-router';

import { CallsForApplicationsTable } from '@/features/calls-for-applications/components/CallsForApplicationsTable';
import { UnrecognisedMagistratEmailsTable } from '@/features/magistrats/components/UnrecognisedMagistratEmailsTable';
import type { CallsForApplicationsPeriod } from '@queries/calls-for-applications.queries';

import type { CallsForApplicationsOutletContext } from './calls-for-applications-outlet-context.type';

function CallsForApplicationsTab(props: { period: CallsForApplicationsPeriod }) {
  const { filtersSlot } = useOutletContext<CallsForApplicationsOutletContext>();

  return <CallsForApplicationsTable filtersSlot={filtersSlot} period={props.period} />;
}

export function OngoingCallsForApplicationsTab() {
  return <CallsForApplicationsTab period="ONGOING" />;
}

export function PastCallsForApplicationsTab() {
  return <CallsForApplicationsTab period="PAST" />;
}

export function UnrecognisedEmailsCallsForApplicationsTab() {
  return <UnrecognisedMagistratEmailsTable />;
}
