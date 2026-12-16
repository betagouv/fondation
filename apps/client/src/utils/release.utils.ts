/** not released to the users yet: staging keeps them for testing. Read at render, so tests stub it */
export function areCallsForApplicationsReleased(): boolean {
  return import.meta.env.VITE_DEPLOY_ENV !== 'production';
}
