import csmLogo from 'documents-assets/assets/logo-csm.svg?raw';

import callForApplicationsCourtOfCassationProfiledMain from './__fixtures__/call-for-applications-court-of-cassation-profiled.main.html?raw';
import callForApplicationsCourtOfCassationMain from './__fixtures__/call-for-applications-court-of-cassation.main.html?raw';
import callForApplicationsSpecificOnePostMain from './__fixtures__/call-for-applications-specific-one-post.main.html?raw';
import callForApplicationsSpecificSeveralPostsMain from './__fixtures__/call-for-applications-specific-several-posts.main.html?raw';
import callForApplicationsCss from './__fixtures__/call-for-applications.css?raw';
import callForApplicationsMain from './__fixtures__/call-for-applications.main.html?raw';
import commonCss from './__fixtures__/common.css?raw';
import { DOCUMENT_FONT_FACES } from './__fixtures__/document-fonts';
import officialReportCss from './__fixtures__/official-report.css?raw';
import officialReportMain from './__fixtures__/official-report.main.html?raw';
import ordreDuJourCss from './__fixtures__/ordre-du-jour.css?raw';
import ordreDuJourMain from './__fixtures__/ordre-du-jour.main.html?raw';
import presentationNoticeCss from './__fixtures__/presentation-notice.css?raw';
import presentationNoticeMain from './__fixtures__/presentation-notice.main.html?raw';

/** Captured from the api renderers, never retold: regenerate from their snapshots when they move */
function document(props: { css: string; main: string }): string {
  return /* html */ `
    <!doctype html>
    <html lang="fr">
      <head>
        <style>${DOCUMENT_FONT_FACES}${commonCss}${props.css}</style>
      </head>
      <body>
        <header>${csmLogo}</header>
        <main>${props.main}</main>
      </body>
    </html>
  `;
}

export function ordreDuJourDocument(): string {
  return document({ css: ordreDuJourCss, main: ordreDuJourMain });
}

const CALL_FOR_APPLICATIONS_MAINS = {
  COURT_OF_CASSATION: callForApplicationsCourtOfCassationMain,
  COURT_OF_CASSATION_PROFILED: callForApplicationsCourtOfCassationProfiledMain,
  GENERAL: callForApplicationsMain,
  SPECIFIC_ONE_POST: callForApplicationsSpecificOnePostMain,
  SPECIFIC_SEVERAL_POSTS: callForApplicationsSpecificSeveralPostsMain,
};

export function callForApplicationsDocument(
  call: keyof typeof CALL_FOR_APPLICATIONS_MAINS = 'GENERAL',
): string {
  return document({ css: callForApplicationsCss, main: CALL_FOR_APPLICATIONS_MAINS[call] });
}

export function officialReportDocument(): string {
  return document({ css: officialReportCss, main: officialReportMain });
}

export function presentationNoticeDocument(): string {
  return document({ css: presentationNoticeCss, main: presentationNoticeMain });
}
