import { load } from 'cheerio';

import { DateOnly } from '../../../../../../utils/date-only';
import { requiresElision } from '../../../../../../utils/french-words';
import { assertIsDefined } from '../../../../../../utils/is-defined';
import { TimeOnly, timeOnlyToString } from '../../../../../../utils/time-only';
import { fullname } from '../../../../../../utils/user.util';
import { FormationEnum } from '../../../../../shared/formation.enum';
import { TypeDeSaisineEnum } from '../../../../../shared/type-de-saisine.enum';
import {
  DocIssuePropositionEnum,
  docIssuePropositionLabel,
} from '../../../../shared/domain/doc-issue-proposition';
import { sanitizeEditedHtml } from '../../../../shared/infrastructure/edited-html';
import {
  commonDocumentCss,
  documentLayout,
} from '../../../../shared/infrastructure/services/renderers/common.html';
import { date } from '../../../../shared/infrastructure/services/renderers/helpers';
import {
  indentedHtml as html,
  SafeHtml,
} from '../../../../shared/infrastructure/services/renderers/safe-html';

function css(): string {
  return /* css */ `
    ${commonDocumentCss()}

    h1 {
      margin-bottom: 0;
    }

    h2 {
      color: var(--deep-blue);
      font-size: 1rem;
      margin-top: 0.25rem;
    }

    h3 {
      color: var(--gold);
      break-after: avoid;

      &:first-of-type {
        margin-top: 3rem;
      }
    }

    main {
      ul {
        list-style: none;
        padding-left: 1rem;
      }

      p {
        line-height: 1.5rem;
      }

      li {
        font-size: 0.8rem;
        line-height: 1.5rem;
        break-inside: avoid;
      }

      li + li {
        margin-top: 1rem;
      }
    }
  `;
}

function header(ctx: {
  date: DateOnly;
  typeDeSaisine: TypeDeSaisineEnum;
  formation: FormationEnum;
}): SafeHtml {
  const saisineTitle = assertIsDefined(
    (
      {
        ['TRANSPARENCE_GDS']: `Proposition du Garde des sceaux`,
      } satisfies Record<TypeDeSaisineEnum, string>
    )[ctx.typeDeSaisine],
    `Le type de saisine n'est pas supporté: "${ctx.typeDeSaisine}"`,
  );

  const formation = ctx.formation === 'PARQUET' ? 'parquet' : 'siège';

  return html`
    <h1>${saisineTitle}</h1>
    <h2>Notice de restitution&nbsp;: séance du ${date(ctx.date)}</h2>
    <p class="formation">Formation compétente à l'égard des magistrats du ${formation}</p>
  `;
}

export type OrdreDuJourProposition = {
  ordreDuJourId: string | null;
  number: number;
  name: string;
  targetedGrade: string;
  targetedPoste: string;
  issue: DocIssuePropositionEnum;
  issueComment: string | null;
};

function displayIssue(ctx: {
  formation: FormationEnum;
  issue: Extract<DocIssuePropositionEnum, 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE'>;
}): string {
  return docIssuePropositionLabel(ctx);
}

function propositionParagraph(proposition: OrdreDuJourProposition): SafeHtml {
  const poste = `${requiresElision(proposition.targetedPoste) ? `d'` : 'de '}${proposition.targetedPoste}`;
  return html`
    <li>
      <strong>${proposition.name}</strong>, pour la proposition au poste ${poste}
      (${proposition.targetedGrade})${proposition.issueComment ? html`, aux motifs que&nbsp;: ${proposition.issueComment}` : ''}.
    </li>
  `;
}

function suspendedPagraphs(ctx: {
  previousCount: number;
  propositions: readonly OrdreDuJourProposition[];
}): SafeHtml | null {
  const propositions = ctx.propositions
    .filter(({ issue }) => issue === 'SURSIS_A_STATUER')
    .sort((a, b) => a.number - b.number);
  if (propositions.length === 0) return null;

  const paragraphs = SafeHtml.join(propositions.map(propositionParagraph), '\n');

  const intro =
    ctx.previousCount > 0
      ? html`Par ailleurs, le Conseil sursoit à statuer pour`
      : html`Le Conseil supérieur de la magistrature sursoit à statuer pour`;

  const list = html`<ul>
    ${paragraphs}
  </ul>`;

  return html`<p>
      ${intro}
      ${propositions.length > 1 ? html`les propositions suivantes&nbsp;:` : html`la proposition suivante&nbsp;:`}
    </p>
    ${list}`;
}

function nonValidatedParagraph(ctx: {
  formation: FormationEnum;
  propositions: readonly OrdreDuJourProposition[];
}): SafeHtml | null {
  const propositions = ctx.propositions
    .filter(({ issue }) => issue === 'AVIS_NON_CONFORME_OU_DEFAVORABLE')
    .sort((a, b) => a.number - b.number);
  if (propositions.length === 0) return null;

  const paragraphs = SafeHtml.join(propositions.map(propositionParagraph), '\n');

  const intro = html`<p>
    Le Conseil supérieur de la magistrature émet un
    <strong
      >${displayIssue({
        formation: ctx.formation,
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
      })}</strong
    >
    ${
      propositions.length > 1
        ? html` aux propositions de nomination suivantes&nbsp;:`
        : html` à la proposition de nomination suivante&nbsp;:`
    }
  </p>`;

  return html`${intro}${html`<ul>
    ${paragraphs}
  </ul>`}`;
}

function pluralCount<T>(items: Iterable<T>, predicate: (value: T) => boolean): 0 | 1 | 2 {
  let count: 0 | 1 | 2 = 0;
  for (const item of items) {
    if (predicate(item)) count++;
    if (count === 2) return count;
  }

  return count as 0 | 1 | 2;
}

function presidentDeSeanceBlock(ctx: {
  formation: FormationEnum;
  presidentDeSeance: { firstName: string; lastName: string };
  propositions: readonly OrdreDuJourProposition[];
}): SafeHtml {
  const nonValidated = nonValidatedParagraph(ctx);

  const nonValidatedCount = pluralCount(
    ctx.propositions,
    ({ issue }) => issue === 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
  );
  const suspended = suspendedPagraphs({
    previousCount: nonValidatedCount,
    propositions: ctx.propositions,
  });

  const validatedCount = pluralCount(ctx.propositions, ({ issue }) => issue === 'AVIS_CONFORME_OU_FAVORABLE');
  const otherCount = pluralCount(ctx.propositions, ({ issue }) => issue !== 'AVIS_CONFORME_OU_FAVORABLE');
  const validatedParagraph =
    validatedCount > 0
      ? html`<p>
          ${
            nonValidated && suspended
              ? `Enfin, le Conseil émet un`
              : nonValidated || suspended
                ? `Par ailleurs, le Conseil émet un`
                : `Le Conseil supérieur de la magistrature émet un`
          }
          <strong>${displayIssue({ formation: ctx.formation, issue: 'AVIS_CONFORME_OU_FAVORABLE' })}</strong>
          ${
            otherCount === 0
              ? validatedCount > 1
                ? html` à toutes les propositions de nomination.`
                : html` à la proposition de nomination.`
              : validatedCount > 1
                ? html` aux autres propositions de nomination.`
                : html` à la proposition de nomination restante.`
          }
        </p> `
      : html`<p>
          Le Conseil supérieur de la magistrature n'émet un
          ${displayIssue({ formation: ctx.formation, issue: 'AVIS_CONFORME_OU_FAVORABLE' })} pour
          <strong>aucune proposition</strong>.
        </p>`;

  const presidentDeSeance = `${requiresElision(ctx.presidentDeSeance.firstName) ? `d'` : 'de '}${fullname(ctx.presidentDeSeance)}`;
  return html`
    <p>Sous la présidence ${presidentDeSeance}&nbsp;:</p>
    ${nonValidated} ${suspended} ${validatedParagraph}
  `;
}

function noticeDeRestitutionSessionSection(ctx: {
  id: string;
  name: string;
  formation: FormationEnum;
  ordresDuJour: readonly {
    comments: readonly string[];
    presidentDeSeance: { firstName: string; lastName: string };
    propositions: readonly OrdreDuJourProposition[];
  }[];
}): SafeHtml {
  const allComments = ctx.ordresDuJour.flatMap(({ comments }) =>
    comments.flatMap((x) => {
      const trimmed = x.trim();
      return trimmed ? [trimmed] : [];
    }),
  );

  const commentParagraph =
    allComments.length > 1
      ? SafeHtml.join([
          html`<p>Commentaires&nbsp;:</p>`,
          html`<ul>
            ${allComments.map((comment) => html`<li>${comment}</li>`)}
          </ul>`,
        ])
      : allComments.length === 1
        ? html`<p>Commentaire&nbsp;: ${allComments[0]!}</p>`
        : '';

  return html`
    <h3>${ctx.name}</h3>
    ${SafeHtml.join(
      ctx.ordresDuJour.map(({ presidentDeSeance, propositions }) =>
        presidentDeSeanceBlock({ formation: ctx.formation, presidentDeSeance, propositions }),
      ),
      '\n',
    )}
    ${commentParagraph}
  `;
}

function endingTime(time: TimeOnly): SafeHtml {
  return html`Heure de fin de la séance de restitution&nbsp;: ${timeOnlyToString(time)}`;
}

function content(ctx: {
  hasRenunciation: boolean;
  representantDsjName: string;
  secretaireDeSeance: { firstName: string; lastName: string };
  sessions: readonly {
    id: string;
    name: string;
    typeDeSaisine: TypeDeSaisineEnum;
    formation: FormationEnum;
    ordresDuJour: readonly {
      comments: readonly string[];
      presidentDeSeance: { firstName: string; lastName: string };
      propositions: readonly OrdreDuJourProposition[];
    }[];
  }[];
  time: TimeOnly;
}): SafeHtml {
  return html`
    ${
      ctx.hasRenunciation
        ? html`<h3>Introduction</h3>
            <p>
              Faire confirmer par la DSJ qu'elle renonce au délai de huit jours prévus à l'article 35 du
              décret du 9 mars 1994 pour la fixation de l'ordre du jour.
            </p>`
        : ''
    }
    ${SafeHtml.join(ctx.sessions.map(noticeDeRestitutionSessionSection), '\n')}

    <h3>Informations administratives</h3>
    <ul>
      <li>DSJ&nbsp;: ${ctx.representantDsjName}</li>
      <li>SG&nbsp;: ${fullname(ctx.secretaireDeSeance)}</li>
      <li>Heure de début de la séance de restitution&nbsp;: ${timeOnlyToString(ctx.time)}</li>
    </ul>
  `;
}

function footer(): SafeHtml {
  return html``;
}

export const noticeDeRestitutionTemplate = documentLayout({
  css,
  header,
  content,
  footer,
});

/** only the content of a notice is edited by hand: the rest of the document stays the template's */
export function withEditedNoticeDeRestitutionContent(props: { edited: string; html: string }): string {
  const doc = load(props.html);
  const edited = load(props.edited)('[data-editable-content]').html() ?? '';
  doc('[data-editable-content]').html(sanitizeEditedHtml(edited));

  return doc.html();
}

export function updateNoticeDeRestitutionMeetingSessionEndingTime(props: {
  html: string;
  meetingSessionEndingTime: TimeOnly;
}): string {
  const doc = load(props.html);
  doc('.content ul:last-of-type').append(
    html`<li>${endingTime(props.meetingSessionEndingTime)}</li>`.toString(),
  );

  return doc.html();
}

/** a notice restituée cannot be edited: the ending time is still the last line its restitution added */
export function removeNoticeDeRestitutionMeetingSessionEndingTime(props: { html: string }): string {
  const doc = load(props.html);
  doc('.content ul:last-of-type > li:last-child').remove();

  return doc.html();
}
