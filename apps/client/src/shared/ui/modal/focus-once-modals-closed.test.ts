import { afterEach, describe, expect, it, vi } from 'vitest';

import { onceModalsClosed } from './focus-once-modals-closed';

describe('onceModalsClosed', () => {
  afterEach(() => document.body.replaceChildren());

  it('waits for the open modal to close', () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.showModal();
    const callback = vi.fn();

    onceModalsClosed(callback);
    expect(callback).not.toHaveBeenCalled();

    dialog.close();
    expect(callback).toHaveBeenCalledOnce();
  });

  it('calls back at once without an open modal', () => {
    const callback = vi.fn();

    onceModalsClosed(callback);

    expect(callback).toHaveBeenCalledOnce();
  });
});
