import { load } from 'cheerio';

import type { DateOnly } from '../../../../utils/date-only';
import { lowerFirst } from '../../../../utils/french-words';
import { fullname } from '../../../../utils/user.util';
import { sanitizeEditedHtml } from '../../../docs/shared/infrastructure/edited-html';
import {
  commonDocumentCss,
  documentLayout,
} from '../../../docs/shared/infrastructure/services/renderers/common.html';
import { conjunctionList, date } from '../../../docs/shared/infrastructure/services/renderers/helpers';
import {
  indentedHtml as html,
  SafeHtml,
} from '../../../docs/shared/infrastructure/services/renderers/safe-html';
import type { GenderEnum } from '../../../shared/gender.enum';
import type { CallForApplicationsType, LolfiCourt } from '../../domain/call-for-applications';
import { postsInSentence, targetPostsOf } from '../../domain/call-for-applications-posts';
import { CALL_FOR_APPLICATIONS_RECIPIENTS } from '../../domain/call-for-applications-recipients';

type President = { firstName: string; gender: GenderEnum; lastName: string };

type Court = Pick<LolfiCourt, 'codejur' | 'libelle' | 'typeJur' | 'ville_jur'>;

type Context = {
  date: DateOnly;
  deadline: DateOnly;
  guidelinesAdaptations: readonly Court[];
  heading: string;
  /** null while no one holds the title */
  president: President | null;
  targetCourts: readonly Court[];
  title: string;
};

function signature(president: President | null): string {
  if (!president) return '';
  return `${president.gender === 'FEMALE' ? 'Mme' : 'M.'} ${fullname(president)}`;
}

function header(): SafeHtml {
  return html``;
}

function footer(): SafeHtml {
  return html``;
}

/** the title sits in the edited text with the style of the heading of the other documents */
function minimalCss(): string {
  return /* css */ `
    ${commonDocumentCss()}

    main p {
      line-height: 1.5rem;
      margin: 0 0 0.75rem;
    }

    h1 {
      color: var(--deep-blue);
      font-family: Montserrat, sans-serif;
      font-size: 1.2rem;
      font-weight: 900;
      margin: 2.5rem 0 0.5rem;
      text-align: center;
      text-transform: uppercase;
    }

    h2 {
      color: var(--deep-blue);
      font-size: 1rem;
      margin: 0 0 2rem;
      text-align: center;
    }

    .signature {
      text-align: right;
    }

    main .deadline {
      font-weight: bold;
      margin: 1.5rem 0;
      text-align: center;
    }

    main .signature {
      margin-top: 3rem;
    }
  `;
}

/** the text the Court of cassation calls start from until their own template */
function minimalContent(ctx: Context): SafeHtml {
  return html`
    <h1>${ctx.heading}</h1>
    <h2>${ctx.title}</h2>
    <p>Il appartient aux personnes souhaitant se porter candidates de le faire avant le&nbsp;:</p>
    <p class="deadline">${date(ctx.deadline, 'do MMMM yyyy')}<br />Minuit</p>
    <p class="signature">${signature(ctx.president)}</p>
  `;
}

/**
 * the editor keeps no class so each block is styled by its tag or by its place on the first page
 * paged.js splits the content between pages: the signature has its own tag since the last paragraph moves
 * and the deadline stays on one page with the sentence before it
 */
function letterCss(): string {
  return /* css */ `
    ${commonDocumentCss()}

    .content > p {
      line-height: 1.5rem;
      margin: 0 0 0.75rem;
      text-align: justify;
    }

    .content:not([data-split-from]) > p:first-child {
      margin: 3.5rem 0 2rem;
      text-align: right;
    }

    .content:not([data-split-from]) > p:nth-child(2) {
      line-height: 1.7rem;
      margin-bottom: 2rem;
      text-align: center;
    }

    .content:not([data-split-from]) > p:nth-child(3) {
      margin: 2.5rem 0 2rem;
    }

    .content > p:has(+ h2) {
      break-inside: avoid;
    }

    .content > h2 {
      border-bottom: 1px solid;
      border-top: 1px solid;
      break-before: avoid;
      break-inside: avoid;
      font-size: 1rem;
      margin: 1.5rem 0;
      padding: 0.75rem 0;
      text-align: center;
    }

    .content > h3 {
      font-size: 0.8rem;
      margin: 3rem 0 0;
      text-align: right;
    }
  `;
}

function opening(ctx: Context): SafeHtml {
  const president = ctx.president?.gender === 'FEMALE' ? 'La présidente' : 'Le président';
  return html`
    <p>Paris, le ${date(ctx.date, 'do MMMM yyyy')}</p>
    <p>
      ${president} de la formation compétente à l'égard des magistrats du siège,<br />à<br />
      ${SafeHtml.join(
        CALL_FOR_APPLICATIONS_RECIPIENTS.map((recipient) => html`${recipient}`),
        '<br />',
      )}
    </p>
  `;
}

function closing(ctx: Context): SafeHtml {
  return html`
    <h2>${date(ctx.deadline, 'do MMMM yyyy')}<br />Minuit</h2>
    <p>
      Pour ce faire, les candidats devront adresser leurs desiderata au Conseil via le portail extranet du
      Conseil et, parallèlement, les saisir par voie électronique via le
      <strong>portail magistrature</strong> de la direction des services judiciaires.
    </p>
    <h3>${signature(ctx.president)}</h3>
  `;
}

function generalContent(ctx: Context): SafeHtml {
  return html`
    ${opening(ctx)}
    <p>
      <strong>Objet&nbsp;:</strong> Appel à candidatures général à des postes relevant du pouvoir de
      proposition du Conseil supérieur de la magistrature - <strong>${lowerFirst(ctx.title)}</strong>
    </p>
    <p>
      La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège
      diffusera prochainement plusieurs circulaires de transparence relatives à des propositions de nomination
      aux fonctions de premier président de cour d'appel et de président de tribunal judiciaire, postes
      vacants ou susceptibles de le devenir.
    </p>
    <p>
      Il appartient aux personnes souhaitant se porter candidates à ces fonctions d'en informer le Conseil.
    </p>
    <p>
      <strong>
        Il est rappelé que les candidatures ne peuvent être valablement formulées qu'à l'occasion des appels à
        candidatures généraux ou spécifiques.
      </strong>
    </p>
    <p>
      <strong>
        Les magistrats candidats à des postes de premier président et de président ne doivent pas limiter
        leurs candidatures aux seuls postes susceptibles de se libérer, mais doivent les envisager pour
        l'ensemble des postes existants. En effet, une proposition arrêtée par le Conseil peut être le point
        de départ de propositions en chaîne.
      </strong>
    </p>
    <p>
      Aucune inscription préalable au tableau d'avancement du troisième grade n'est exigée pour candidater.
    </p>
    <p>
      <strong>Il appartient aux personnes souhaitant se porter candidates de le faire avant le&nbsp;:</strong>
    </p>
    ${closing(ctx)}
  `;
}

/** an adaptation of the guidelines names only the posts and courts it concerns */
function guidelinesAdaptation(courts: readonly Court[]): SafeHtml | null {
  if (courts.length === 0) return null;
  const posts = targetPostsOf(courts);
  return html`
    <p>
      <strong>
        Au regard du nombre limité de candidatures ${posts.length > 1 ? 'aux fonctions' : 'à la fonction'} de
        ${postsInSentence(posts)}, le Conseil se réserve la possibilité, pour l'examen
        ${courts.length > 1 ? 'de ces mouvements' : 'de ce mouvement'}, d'adapter ses lignes directrices de
        gestion, notamment celle tenant à la durée d'affectation dans le poste actuel.
      </strong>
    </p>
  `;
}

/** the wording follows the number of posts and of courts: one post may open in several courts */
function specificContent(ctx: Context): SafeHtml {
  const posts = targetPostsOf(ctx.targetCourts);
  const severalPosts = posts.length > 1;
  const severalCourts = ctx.targetCourts.length > 1;
  return html`
    ${opening(ctx)}
    <p>
      <strong>Objet&nbsp;:</strong> Appel à candidatures pour ${severalPosts ? 'les postes' : 'le poste'}
      relevant du pouvoir de proposition du Conseil supérieur de la magistrature -
      <strong>${conjunctionList(posts)}</strong>
    </p>
    <p>
      La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit
      prochainement établir ${severalCourts ? 'des propositions' : 'une proposition'} de nomination
      ${severalPosts ? 'aux fonctions' : 'à la fonction'} de ${postsInSentence(posts)},
      ${severalCourts ? 'postes susceptibles de devenir vacants' : 'poste susceptible de devenir vacant'}.
    </p>
    ${guidelinesAdaptation(ctx.guidelinesAdaptations)}
    <p>
      Aucune inscription préalable au tableau d'avancement du troisième grade n'est exigée pour candidater.
    </p>
    <p>
      <strong>
        Il appartient aux personnes souhaitant se porter candidates
        ${severalPosts ? 'à ces fonctions' : 'à cette fonction'} de le faire avant le&nbsp;:
      </strong>
    </p>
    ${closing(ctx)}
  `;
}

const TEMPLATES = {
  CCASS: documentLayout({ content: minimalContent, css: minimalCss, footer, header }),
  GENERAL: documentLayout({ content: generalContent, css: letterCss, footer, header }),
  SPECIFIC: documentLayout({ content: specificContent, css: letterCss, footer, header }),
} satisfies Record<CallForApplicationsType, unknown>;

const LETTER_HEADINGS = [
  { label: 'Date limite', level: 2 },
  { label: 'Signature', level: 3 },
] as const;

/** the headings each template styles on its own so that an agent can set them back in the editor */
export const CALL_FOR_APPLICATIONS_DOCUMENT_HEADINGS: Record<
  CallForApplicationsType,
  readonly { label: string; level: 2 | 3 }[]
> = {
  CCASS: [],
  GENERAL: LETTER_HEADINGS,
  SPECIFIC: LETTER_HEADINGS,
};

export function callForApplicationsDocumentHtml(
  ctx: Context & { edited: string | null; type: CallForApplicationsType },
): string {
  const generated = TEMPLATES[ctx.type].render(ctx);
  if (ctx.edited === null) return generated;

  const doc = load(generated);
  doc('[data-editable-content]').html(sanitizeEditedHtml(ctx.edited));
  return doc.html();
}

/** null without a text to keep */
export function editedContentOf(page: string): string | null {
  const content = load(page)('[data-editable-content]');
  if (content.length === 0) return null;

  const edited = sanitizeEditedHtml(content.html() ?? '');
  return load(edited).text().trim() ? edited : null;
}
