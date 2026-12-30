import { load } from 'cheerio';

import type { DateOnly } from '../../../../utils/date-only';
import { lowerFirst, requiresElision } from '../../../../utils/french-words';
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
import type {
  AppelACandidaturesType,
  LolfiJuridiction,
  TargetJuridictionType,
} from '../../domain/appel-a-candidatures';
import type { AppelACandidaturesSignatory } from '../../domain/appel-a-candidatures-document';
import {
  courDeCassationPostesOf,
  generalAppelHeadFonctionsOf,
  generalAppelHeadOfJuridictionTitlesOf,
  postesInSentence,
  targetPostesOf,
} from '../../domain/appel-a-candidatures-postes';
import { type Recipient, recipientLinesOf } from '../../domain/appel-a-candidatures-recipients';
import type { TargetPoste } from '../../domain/target-poste';

type Holder = { firstName: string; gender: GenderEnum; lastName: string; titre: string | null };

/** the fonction au CSM picked for the appel even while no account holds it */
type Signatory = { fonctionAuCsm: AppelACandidaturesSignatory; holder: Holder | null };

type Juridiction = Pick<LolfiJuridiction, 'codejur' | 'libelle' | 'typeJur' | 'ville_jur'>;

type Context = {
  date: DateOnly;
  deadline: DateOnly;
  guidelinesAdaptations: readonly Juridiction[];
  /** the président suppléant names the president they replace: null while no one holds the presidence */
  presidentGender: GenderEnum | null;
  recipients: readonly Recipient[];
  signatory: Signatory;
  targetJuridictions: readonly Juridiction[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPostes: readonly Omit<TargetPoste, 'id'>[];
  title: string;
};

function signature({ holder }: Signatory): string {
  if (!holder) return '';
  return `${holder.gender === 'FEMALE' ? 'Mme' : 'M.'} ${fullname(holder)}`;
}

const FORMATION = "de la formation compétente à l'égard des magistrats du siège";

/** the président suppléant gives their own titre before the fonction au CSM they hold for the appel */
function sender({ fonctionAuCsm, holder }: Signatory, presidentGender: GenderEnum | null): SafeHtml {
  const female = holder?.gender === 'FEMALE';
  if (fonctionAuCsm === 'PRESIDENT_SIEGE')
    return html`${female ? 'La présidente' : 'Le président'} ${FORMATION}`;
  const titre = holder?.titre?.trim();
  if (!titre) return html`${female ? 'La présidente suppléante' : 'Le président suppléant'} ${FORMATION}`;
  const article = requiresElision(titre) ? "L'" : female ? 'La ' : 'Le ';
  const president = presidentGender === 'FEMALE' ? 'la présidente' : 'le président';
  return html`${article}${lowerFirst(titre)},<br />${female ? 'suppléante' : 'suppléant'} ${president}
    ${FORMATION}`;
}

function header(): SafeHtml {
  return html``;
}

function footer(): SafeHtml {
  return html``;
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
  return html`
    <p>Paris, le ${date(ctx.date, 'do MMMM yyyy')}</p>
    <p>
      ${sender(ctx.signatory, ctx.presidentGender)},<br />à<br />
      ${SafeHtml.join(
        recipientLinesOf(ctx.recipients).map((recipient) => html`${recipient}`),
        '<br />',
      )}
    </p>
  `;
}

const PORTAIL_MAGISTRATURE = 'http://lolfi.dsj.intranet.justice.gouv.fr/portail-magistrature/';

function closing(ctx: Context): SafeHtml {
  return html`
    <h2>${date(ctx.deadline, 'do MMMM yyyy')}<br />Minuit</h2>
    <p>
      Pour ce faire, les candidats devront adresser leurs desiderata au Conseil via le portail extranet du
      Conseil et, parallèlement, les saisir par voie électronique via le
      <strong><a href="${PORTAIL_MAGISTRATURE}">portail magistrature</a></strong> de la direction des services
      judiciaires.
    </p>
    <h3>${signature(ctx.signatory)}</h3>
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
      aux fonctions
      ${postesInSentence(generalAppelHeadOfJuridictionTitlesOf(ctx.targetJuridictionTypes).map(lowerFirst))},
      postes vacants ou susceptibles de le devenir.
    </p>
    <p>
      <strong>
        Il est rappelé que les candidatures ne peuvent être valablement formulées qu'à l'occasion des appels à
        candidatures généraux ou spécifiques.
      </strong>
    </p>
    <p>
      <strong>
        Les magistrats candidats à des postes
        ${postesInSentence(generalAppelHeadFonctionsOf(ctx.targetJuridictionTypes))} ne doivent pas limiter
        leurs candidatures aux seuls postes susceptibles de se libérer, mais doivent les envisager pour
        l'ensemble des postes existants. En effet, une proposition arrêtée par le Conseil peut être le point
        de départ de propositions en chaîne.
      </strong>
    </p>
    <p>
      Aucune inscription préalable au tableau d'avancement du troisième grade n'est exigée pour candidater.
    </p>
    <p>
      <strong>
        Il appartient aux personnes souhaitant se porter candidates à ces fonctions d'en informer le Conseil
        avant le&nbsp;:
      </strong>
    </p>
    ${closing(ctx)}
  `;
}

/** an adaptation of the guidelines names only the postes it concerns */
function guidelinesAdaptation(
  postes: readonly string[],
  several: { movements: boolean; postes: boolean },
  place = '',
): SafeHtml | null {
  if (postes.length === 0) return null;
  return html`
    <p>
      <strong>
        Au regard du nombre limité de candidatures ${several.postes ? 'aux fonctions' : 'à la fonction'}
        ${postesInSentence(postes)}${place}, le Conseil se réserve la possibilité, pour l'examen
        ${several.movements ? 'de ces mouvements' : 'de ce mouvement'}, d'adapter ses lignes directrices de
        gestion, notamment celle tenant à la durée d'affectation dans le poste actuel.
      </strong>
    </p>
  `;
}

/** the wording follows the number of postes and of juridictions: one poste may open in several juridictions */
function specificContent(ctx: Context): SafeHtml {
  const postes = targetPostesOf(ctx.targetJuridictions);
  const adaptedPostes = targetPostesOf(ctx.guidelinesAdaptations);
  const severalPostes = postes.length > 1;
  const severalJuridictions = ctx.targetJuridictions.length > 1;
  return html`
    ${opening(ctx)}
    <p>
      <strong>Objet&nbsp;:</strong> Appel à candidatures pour ${severalPostes ? 'les postes' : 'le poste'}
      relevant du pouvoir de proposition du Conseil supérieur de la magistrature -
      <strong>${conjunctionList(postes)}</strong>
    </p>
    <p>
      La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit
      prochainement établir ${severalJuridictions ? 'des propositions' : 'une proposition'} de nomination
      ${severalPostes ? 'aux fonctions' : 'à la fonction'} ${postesInSentence(postes)},
      ${severalJuridictions ? 'postes susceptibles de devenir vacants' : 'poste susceptible de devenir vacant'}.
    </p>
    ${guidelinesAdaptation(adaptedPostes, {
      movements: ctx.guidelinesAdaptations.length > 1,
      postes: adaptedPostes.length > 1,
    })}
    <p>
      Aucune inscription préalable au tableau d'avancement du troisième grade n'est exigée pour candidater.
    </p>
    <p>
      <strong>
        Il appartient aux personnes souhaitant se porter candidates
        ${severalPostes ? 'à ces fonctions' : 'à cette fonction'} de le faire avant le&nbsp;:
      </strong>
    </p>
    ${closing(ctx)}
  `;
}

/** the template of a profiled appel drops the vacancy for every poste of the appel: profiled or not */
function courDeCassationContent(ctx: Context): SafeHtml {
  const postes = courDeCassationPostesOf(ctx.targetPostes);
  const several = ctx.targetPostes.length > 1;
  const adaptedPostes = ctx.targetPostes.filter(({ adaptsGuidelines }) => adaptsGuidelines);
  // both grades of auditor make one poste but two movements
  const adapted = adaptedPostes.length > 1;
  const vacancy = several
    ? ', postes susceptibles de devenir vacants'
    : ', poste susceptible de devenir vacant';
  return html`
    ${opening(ctx)}
    <p>
      <strong>Objet&nbsp;:</strong> Appel à candidatures pour ${several ? 'les postes' : 'le poste'} relevant
      du pouvoir de proposition du Conseil supérieur de la magistrature -
      <strong>${conjunctionList(postes)} à la Cour de cassation</strong>
    </p>
    <p>
      La formation du Conseil supérieur de la magistrature compétente à l'égard des magistrats du siège doit
      prochainement établir ${several ? 'des propositions' : 'une proposition'} de nomination
      ${several ? 'aux fonctions' : 'à la fonction'} ${postesInSentence(postes)} à la Cour de
      cassation${ctx.targetPostes.some(({ profiled }) => profiled) ? '' : vacancy}.
    </p>
    ${guidelinesAdaptation(
      courDeCassationPostesOf(adaptedPostes),
      { movements: adapted, postes: adapted },
      ' à la Cour de cassation',
    )}
    <p>
      <strong>
        Il appartient aux personnes souhaitant se porter candidates
        ${several ? 'à ces fonctions' : 'à cette fonction'} de le faire avant le&nbsp;:
      </strong>
    </p>
    ${closing(ctx)}
  `;
}

const TEMPLATES = {
  CCASS: documentLayout({ content: courDeCassationContent, css: letterCss, footer, header }),
  GENERAL: documentLayout({ content: generalContent, css: letterCss, footer, header }),
  SPECIFIC: documentLayout({ content: specificContent, css: letterCss, footer, header }),
} satisfies Record<AppelACandidaturesType, unknown>;

const LETTER_HEADINGS = [
  { label: 'Date limite', level: 2 },
  { label: 'Signature', level: 3 },
] as const;

/** the headings each template styles on its own so that an agent can set them back in the editor */
export const APPEL_A_CANDIDATURES_DOCUMENT_HEADINGS: Record<
  AppelACandidaturesType,
  readonly { label: string; level: 2 | 3 }[]
> = {
  CCASS: LETTER_HEADINGS,
  GENERAL: LETTER_HEADINGS,
  SPECIFIC: LETTER_HEADINGS,
};

export function appelACandidaturesDocumentHtml(
  ctx: Context & { edited: string | null; type: AppelACandidaturesType },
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
