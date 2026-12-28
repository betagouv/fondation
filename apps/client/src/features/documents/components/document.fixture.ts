import csmLogo from 'documents-assets/assets/logo-csm.svg?raw';

import appelACandidaturesCourDeCassationProfiledMain from './__fixtures__/appel-a-candidatures-cour-de-cassation-profiled.main.html?raw';
import appelACandidaturesCourDeCassationMain from './__fixtures__/appel-a-candidatures-cour-de-cassation.main.html?raw';
import appelACandidaturesSpecificOnePostMain from './__fixtures__/appel-a-candidatures-specific-one-post.main.html?raw';
import appelACandidaturesSpecificSeveralPostsMain from './__fixtures__/appel-a-candidatures-specific-several-posts.main.html?raw';
import appelACandidaturesCss from './__fixtures__/appel-a-candidatures.css?raw';
import appelACandidaturesMain from './__fixtures__/appel-a-candidatures.main.html?raw';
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

const APPEL_A_CANDIDATURES_MAINS = {
  COUR_DE_CASSATION: appelACandidaturesCourDeCassationMain,
  COUR_DE_CASSATION_PROFILED: appelACandidaturesCourDeCassationProfiledMain,
  GENERAL: appelACandidaturesMain,
  SPECIFIC_ONE_POST: appelACandidaturesSpecificOnePostMain,
  SPECIFIC_SEVERAL_POSTS: appelACandidaturesSpecificSeveralPostsMain,
};

export function appelACandidaturesDocument(
  appel: keyof typeof APPEL_A_CANDIDATURES_MAINS = 'GENERAL',
): string {
  return document({ css: appelACandidaturesCss, main: APPEL_A_CANDIDATURES_MAINS[appel] });
}

export function officialReportDocument(): string {
  return document({ css: officialReportCss, main: officialReportMain });
}

export function presentationNoticeDocument(): string {
  return document({ css: presentationNoticeCss, main: presentationNoticeMain });
}
