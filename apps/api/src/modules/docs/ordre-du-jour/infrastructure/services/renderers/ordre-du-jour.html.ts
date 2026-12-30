import { DateOnly } from '../../../../../../utils/date-only';
import { requiresElision } from '../../../../../../utils/french-words';
import { FormationEnum } from '../../../../../shared/formation.enum';
import { GenderEnum } from '../../../../../shared/gender.enum';
import { UserFonctionAuCsmEnum } from '../../../../../shared/user-fonction-au-csm.enum';
import {
  commonDocumentCss,
  documentLayout,
} from '../../../../shared/infrastructure/services/renderers/common.html';
import {
  conjunctionList,
  date,
  readsTheSame,
  titled,
} from '../../../../shared/infrastructure/services/renderers/helpers';
import { html, SafeHtml } from '../../../../shared/infrastructure/services/renderers/safe-html';
import { Template } from '../../../../shared/infrastructure/services/renderers/templates.types';
import { OrdreDuJourBlockProposition } from '../../../domain/ordre-du-jour-doc-block';

type OrdreDuJourRenderContextProposition = {
  currentGrade: string;
  currentPoste: string | null;
  id: bigint;
  name: string;
  number: number;
  propositionId: string | null;
  rapporteurs: readonly string[];
  targetedGrade: string;
  targetedPoste: string | null;
};

export type OrdreDuJourRenderContext = {
  date: DateOnly;
  formation: FormationEnum;
  presidentDeSeance: {
    firstName: string;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    gender: GenderEnum;
    lastName: string;
  };
  propositions: readonly OrdreDuJourRenderContextProposition[];
  sessionMeetingDate: DateOnly;
  userDefinedBlocks: {
    propositions: Map<
      bigint,
      {
        editedAt: Date | null;
        editedBy: { id: string; name: string } | null;
        html: string;
        isOutdated: boolean;
      }
    >;
  };
};

function ordreDuJourHeader(ctx: OrdreDuJourRenderContext): SafeHtml {
  return html`
    <h1>Avis du Conseil supérieur de la magistrature</h1>
    <p class="formation">
      ${
        ctx.formation === 'SIEGE'
          ? `Formation compétente à l'égard des magistrats du siège`
          : `Formation compétente à l'égard des magistrats du parquet`
      }
    </p>
    <div class="subtitle-row">
      <p class="subtitle">Ordre du jour</p>
      <p class="date">Séance du ${date(ctx.sessionMeetingDate, 'do MMMM yyyy')}</p>
    </div>
    <p class="introduction">Sur la proposition du garde des Sceaux de nommer&nbsp;:</p>
  `;
}

function displayPropositionContent(ctx: {
  ignoreUserDefinedContent?: true;
  proposition: OrdreDuJourRenderContextProposition;
  root: OrdreDuJourRenderContext;
}): SafeHtml {
  const userDefinedContent = ctx.root.userDefinedBlocks.propositions.get(ctx.proposition.id)?.html;
  if (!ctx.ignoreUserDefinedContent && userDefinedContent) return new SafeHtml(userDefinedContent);

  const currentPoste = ctx.proposition.currentPoste
    ? `, actuellement ${ctx.proposition.currentPoste} (${ctx.proposition.currentGrade})`
    : '';
  const targetPoste = ctx.proposition.targetedPoste
    ? `, au poste ${requiresElision(ctx.proposition.targetedPoste) ? `d'` : 'de '}${ctx.proposition.targetedPoste} (${ctx.proposition.targetedGrade})`
    : '';
  const rapporteurs =
    ctx.proposition.rapporteurs.length > 0
      ? `, au rapport de ${conjunctionList(ctx.proposition.rapporteurs)}`
      : '';

  return html`<strong>${ctx.proposition.name}</strong>${currentPoste}${targetPoste}${rapporteurs}.`;
}

function ordreDuJourNominationParagraph(ctx: {
  index: number;
  proposition: OrdreDuJourRenderContextProposition;
  root: OrdreDuJourRenderContext;
}): SafeHtml {
  const content = displayPropositionContent({ proposition: ctx.proposition, root: ctx.root });

  return html`<p data-proposition="${ctx.index}">${content}</p>`;
}

function ordreDuJourContent(ctx: OrdreDuJourRenderContext): SafeHtml {
  return html` ${SafeHtml.join(
    ctx.propositions.map((proposition, index) =>
      ordreDuJourNominationParagraph({ index: index + 1, proposition, root: ctx }),
    ),
    '\n',
  )}`;
}

function ordreDuJourFooter(ctx: OrdreDuJourRenderContext): SafeHtml {
  return html`
    <p class="redaction-place">Fait à Paris, le ${date(ctx.date, 'do MMMM yyyy')}</p>
    <p class="signature">${titled(ctx.presidentDeSeance)}</p>
  `;
}

function ordreDuJourCss(): string {
  return /*css */ `
    ${commonDocumentCss()}

    main {
      .content p {
        text-indent: 2rem;
        text-align: justify;
        text-wrap: pretty;
        line-height: 1.5rem;
        break-inside: avoid;

        strong {
          font-weight: 600;
        }
      }

      .header {
        .subtitle-row {
          margin-top: 3rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        p.introduction {
          text-indent: 0;
          text-align: left;
          margin-top: 3rem;
          margin-bottom: 1.5rem;
          font-weight: bold;
        }

        .subtitle {
          font-family: Montserrat, sans-serif;
          margin: 0;
          text-align: left;
          text-transform: uppercase;
          color: var(--gold);
          font-size: 1rem;
          font-weight: 900;
        }

        .date {
          font-size: 0.9rem;
          margin: 0;
          text-align: left;
        }
      }

      .footer {
        break-before: avoid;
        break-inside: avoid;
        margin-top: 3rem;
        font-size: 0.8rem;

        .signature {
          margin-top: 5rem;
          text-align: right;
        }
      }
    }
  `;
}

export const ordreDuJourTemplate: Template<OrdreDuJourRenderContext> = documentLayout({
  content: ordreDuJourContent,
  css: ordreDuJourCss,
  footer: ordreDuJourFooter,
  header: ordreDuJourHeader,
} as any) as any;

export function* ordreDuJourBlocks(ctx: OrdreDuJourRenderContext): Iterable<OrdreDuJourBlockProposition> {
  for (const proposition of ctx.propositions) {
    const userDefined = ctx.userDefinedBlocks.propositions.get(proposition.id);

    // every block carries the text the document proposes, so the editor can mark what the reader
    // changes as they type, before anything is saved. An untouched block reads the same both ways.
    const generatedHtml = displayPropositionContent({
      ignoreUserDefinedContent: true,
      proposition,
      root: ctx,
    }).toString();
    const html = userDefined?.html
      ? displayPropositionContent({ proposition, root: ctx }).toString()
      : generatedHtml;
    const edited = Boolean(userDefined?.html) && !readsTheSame(html, generatedHtml);

    yield {
      edited,
      editedAt: edited ? (userDefined?.editedAt ?? null) : null,
      editedBy: edited ? (userDefined?.editedBy ?? null) : null,
      generatedHtml,
      html,
      id: proposition.id,
      kind: 'proposition',
      outdated: Boolean(userDefined?.isOutdated),
      propositionId: proposition.propositionId,
      rapporteurs: proposition.rapporteurs,
      weight: proposition.number,
    };
  }
}
