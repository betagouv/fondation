import { globSync } from 'node:fs';
import { join } from 'node:path';

import { LOGGED_ACTIONS } from './domain/logged-action';
import { loggedActionsOf } from './log-action.decorator';

describe('LogAction', () => {
  // an action no route declares would never reach the log, whatever its filter promises
  it('is declared by a route for every action', async () => {
    const declared = new Set<string>();
    const modules = join(__dirname, '..');

    for (const file of globSync('**/*.controller.ts', { cwd: modules })) {
      const exported = (await import(join(modules, file))) as Record<string, unknown>;
      for (const value of Object.values(exported)) {
        if (typeof value !== 'function') continue;
        const prototype = value.prototype as Record<string, unknown> | undefined;
        for (const key of Object.getOwnPropertyNames(prototype ?? {})) {
          const handler = prototype?.[key];
          if (typeof handler === 'function')
            for (const { action } of loggedActionsOf(handler)) declared.add(action);
        }
      }
    }

    // the login route has no person yet: the authentication writes its line (`internalRecordLogin`)
    const outsideRoutes = new Set(['LOGGED_IN']);
    expect([...declared].sort()).toEqual(
      LOGGED_ACTIONS.filter((action) => !outsideRoutes.has(action)).sort(),
    );
  }, 30_000);
});
