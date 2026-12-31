import { useCallback, useState, type PropsWithChildren } from 'react';

import { JobContext } from './job.context';

export function SelectedJobProvider(props: PropsWithChildren) {
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const selectProposition = useCallback(
    (id: string | null) => setSelectedFileId((selected) => (selected === id ? null : id)),
    [setSelectedFileId],
  );

  return (
    <JobContext.Provider value={{ selectedFileId, toggleFile: selectProposition }}>
      {props.children}
    </JobContext.Provider>
  );
}
