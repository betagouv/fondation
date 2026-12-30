import type { ExcludedJuridictionConflict } from '../context/membre-excluded-juridictions';

import { ExcludedJuridictionIcon } from './ExcludedJuridictionIcon';
import { ExcludedJuridictionLines } from './ExcludedJuridictionLines';

export function ExcludedJuridictionNotice(props: { conflicts: readonly ExcludedJuridictionConflict[] }) {
  return (
    /** @warning the live region is always rendered: a screen reader ignores one that appears already filled */
    <div role="status">
      {props.conflicts.length > 0 && (
        <div className="mt-1 flex items-start gap-2 text-sm text-(--text-default-warning)">
          <ExcludedJuridictionIcon />
          <ExcludedJuridictionLines conflicts={props.conflicts} />
        </div>
      )}
    </div>
  );
}
