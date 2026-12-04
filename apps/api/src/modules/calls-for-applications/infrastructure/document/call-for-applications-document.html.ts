import { load } from 'cheerio';

import type { DateOnly } from '../../../../utils/date-only';
import { fullname } from '../../../../utils/user.util';
import { sanitizeEditedHtml } from '../../../docs/shared/infrastructure/edited-html';
import {
  commonDocumentCss,
  documentLayout,
} from '../../../docs/shared/infrastructure/services/renderers/common.html';
import { date } from '../../../docs/shared/infrastructure/services/renderers/helpers';
import {
  indentedHtml as html,
  type SafeHtml,
} from '../../../docs/shared/infrastructure/services/renderers/safe-html';
import type { GenderEnum } from '../../../shared/gender.enum';

type President = { firstName: string; gender: GenderEnum; lastName: string };

type Context = {
  deadline: DateOnly;
  heading: string;
  /** null while no one holds the title */
  president: President | null;
  title: string;
};

/** the title sits in the edited text with the style of the heading of the other documents */
function css(): string {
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

function header(): SafeHtml {
  return html``;
}

/** the text each type starts from until its own template */
function content(ctx: Context): SafeHtml {
  return html`
    <h1>${ctx.heading}</h1>
    <h2>${ctx.title}</h2>
    <p>Il appartient aux personnes souhaitant se porter candidates de le faire avant le&nbsp;:</p>
    <p class="deadline">${date(ctx.deadline, 'do MMMM yyyy')}<br />Minuit</p>
    <p class="signature">
      ${ctx.president ? `${ctx.president.gender === 'FEMALE' ? 'Mme' : 'M.'} ${fullname(ctx.president)}` : ''}
    </p>
  `;
}

function footer(): SafeHtml {
  return html``;
}

const callForApplicationsDocumentTemplate = documentLayout({ content, css, footer, header });

export function callForApplicationsDocumentHtml(ctx: Context & { edited: string | null }): string {
  const generated = callForApplicationsDocumentTemplate.render(ctx);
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
