import { DocActionDelete } from './DocActionDelete';
import { DocActionOfficialReportMetadata } from './DocActionOfficialReportMetadata';
import { DocActionOrdreDuJourFiles } from './DocActionOrdreDuJourFiles';
import { DocActionOrdreDuJourMetadata } from './DocActionOrdreDuJourMetadata';
import { DocActionUpdate } from './DocActionUpdate';
import type { SessionDocument } from './session-document-groups';

export function SessionDocumentActions(props: {
  disabled: boolean;
  doc: SessionDocument;
  sessionId: string;
}) {
  const { disabled, doc, sessionId } = props;

  return (
    <div className="flex shrink-0 items-center gap-1">
      {doc.type === 'ordreDuJour' ? (
        <>
          <DocActionOrdreDuJourMetadata
            disabled={disabled}
            name={doc.name}
            ordreDuJourId={doc.id}
            sessionId={sessionId}
          />
          <DocActionOrdreDuJourFiles
            disabled={disabled}
            name={doc.name}
            ordreDuJourId={doc.id}
            sessionId={sessionId}
          />
        </>
      ) : (
        <DocActionOfficialReportMetadata disabled={disabled} officialReport={doc} sessionId={sessionId} />
      )}
      <DocActionUpdate disabled={disabled} doc={doc} sessionId={sessionId} />
      <DocActionDelete disabled={disabled} doc={doc} sessionId={sessionId} />
    </div>
  );
}
