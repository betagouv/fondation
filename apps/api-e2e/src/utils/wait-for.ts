import { setTimeout as sleep } from 'node:timers/promises';

/**
 * @param options
 * @param [options.interval=100]
 * @param [options.timeout=12000] two waits in a row, as `sessions.createOne` does, fit within the 30 s of a test, so
 * that the last error of `action` tells what never came; a test that chains more waits sets its own timeout
 */
export async function waitFor<T>(
  action: () => T,
  options: { timeout?: number; interval?: number } = {},
): Promise<Awaited<T>> {
  const { interval = 100, timeout = 12_000 } = options;
  const signal = AbortSignal.timeout(timeout);

  return new Promise<any>((resolve, reject) => {
    let lastError: unknown;

    signal.addEventListener('abort', () => {
      reject(new Error(`Function timed out after ${timeout} ms`, { cause: lastError }));
    });

    const wrapper = (): Promise<unknown> =>
      Promise.resolve()
        .then(() => {
          if (signal.aborted) {
            reject(lastError);
            throw new Error();
          }

          return action();
        })
        .then(
          (value) => resolve(value),
          (error) => {
            if (signal.aborted) return;

            lastError = error;
            return sleep(interval).then(wrapper);
          },
        );

    return wrapper();
  });
}
