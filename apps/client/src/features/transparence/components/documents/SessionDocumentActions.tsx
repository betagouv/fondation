import { DocActionDelete } from './DocActionDelete';
import { DocActionOrdreDuJourMetadata } from './DocActionOrdreDuJourMetadata';
import { DocActionOrdreDuJourPropositions } from './DocActionOrdreDuJourPropositions';
import { DocActionProcesVerbalMetadata } from './DocActionProcesVerbalMetadata';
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
          <DocActionOrdreDuJourPropositions
            disabled={disabled}
            name={doc.name}
            ordreDuJourId={doc.id}
            sessionId={sessionId}
          />
        </>
      ) : (
        <DocActionProcesVerbalMetadata disabled={disabled} procesVerbal={doc} sessionId={sessionId} />
      )}
      <DocActionUpdate disabled={disabled} doc={doc} sessionId={sessionId} />
      <DocActionDelete disabled={disabled} doc={doc} sessionId={sessionId} />
    </div>
  );
}
