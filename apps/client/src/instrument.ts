import * as Sentry from '@sentry/react';
import { useEffect } from 'react';
import { createRoutesFromChildren, matchRoutes, useLocation, useNavigationType } from 'react-router';

import { WITHOUT_PERSONAL_DATA } from './observability';

Sentry.init({
  ...WITHOUT_PERSONAL_DATA,
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_DEPLOY_ENV,
  ignoreErrors: [/UnauthorizedHttpException/],
  integrations: [
    Sentry.reactRouterV7BrowserTracingIntegration({
      createRoutesFromChildren,
      matchRoutes,
      useEffect,
      useLocation,
      useNavigationType,
    }),
  ],
  release: [`fondation-client`, import.meta.env.VITE_TAGGED_VERSION].filter((x) => !!x?.trim()).join('@'),
  sampleRate: 1.0,
  sendDefaultPii: false,
  tracesSampleRate: 0.2,
  tunnel: '/monitoring',
});
