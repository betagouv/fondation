import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { errorAnswerShape } from '../../framework/exception';
import { FILE_NAME_MAX_LENGTH } from '../../framework/files';
import { CANDIDATURE_MAGISTRAT_STATUSES, CANDIDATURE_STATUSES } from '../domain/candidature';
import { CANDIDATURE_ATTACHMENT_MAX_BYTES, SIGNATURE_BYTES } from '../domain/candidature-attachment';
import { CANDIDATURE_SG_COMMENT_MAX_LENGTH } from '../domain/candidature-sg-comment';
import { CANDIDATURE_STATES } from '../domain/listed-candidature';

/**
 * A line break counts as one character as in a textarea of the site. Only the NUL byte is refused: Postgres cannot
 * store it
 */
const text = (max: number) =>
  z
    .string()
    .overwrite((value) => value.replaceAll('\r\n', '\n'))
    .trim()
    .max(max)
    .regex(/^[^\0]*$/);
const TEXT_MAX_LENGTH = 200;
const MAGISTRAT_COMMENT_MAX_LENGTH = 2_000;
// Any UUID, whatever its version, as ParseUUIDPipe takes one on the routes of the public API: z.uuid() would refuse
// in a body an identifier a route took, as the `attachmentId` of a file
const identifier = () => z.guid();
// Replaced at each sending under the lock of the appel: a bound keeps that short
const RELATED_MAGISTRATS_MAX = 20;

// The body of "Envoyer une candidature" in the SFD field for field and in its order
export class SendCandidatureDto extends createZodDto(
  z.object({
    appelACandidatures: z
      .object({ id: identifier() })
      .meta({ description: 'The appel the candidature came in through: the same at each sending' }),
    attachment: z
      .object({
        id: identifier().meta({ description: 'The `attachmentId` the file was sent under' }),
        name: z
          .string()
          .trim()
          .min(1)
          .max(FILE_NAME_MAX_LENGTH)
          // nobody types them, and Postgres refuses the NUL byte
          .regex(/^\P{Cc}*$/u)
          .meta({ description: 'The name of the file, extension included, as the magistrat sees it' }),
      })
      .nullable()
      .meta({
        description:
          'The file sent before with `PUT /api/public/v1/attachments/{attachmentId}`, `null` without any. Its ' +
          'name comes with the candidature, not with the file: the last version of the candidature gives it. ' +
          'Several candidatures can cite the same file. Fondation does not check that the file was sent for this ' +
          '_Magistrat_: the site is trusted with it',
      }),
    changedAt: z.iso.datetime({ offset: true }).meta({
      description:
        'When, on the site, the change this sending carries was made, kept to the millisecond. The latest change ' +
        'wins, whatever the order the sendings come in: a sending changed before the candidature Fondation has, or ' +
        'at the same millisecond, is ignored (204). Fondation judges the deadline of the appel on it (in Paris), not ' +
        'on when the sending comes in',
    }),
    comment: text(MAGISTRAT_COMMENT_MAX_LENGTH)
      .nullish()
      .transform((comment) => comment || null)
      .meta({
        description:
          `What the magistrat typed in the "Commentaire" field of the form. ${MAGISTRAT_COMMENT_MAX_LENGTH} ` +
          'characters at most once trimmed. Left out, `null` or empty when there is none. Each version replaces the ' +
          'previous one',
      }),
    contact: z
      .object({ email: text(254).min(1), phone: text(30).min(1) })
      .meta({ description: 'Typed at the deposit: they can differ from those Fondation knows' }),
    magistrat: z.object({ id: identifier() }).meta({
      description: 'Its identifier in Fondation: its name does not travel, Fondation knows it already',
    }),
    magistratStatus: z.enum(CANDIDATURE_MAGISTRAT_STATUSES).meta({
      description:
        '- `VERIFIED`: the last status known at the deposit is `ACTIVE` and less than 24 hours old\n' +
        '- `UNVERIFIED`: the site recorded the deposit with an unverified status, after a failure or a 404 of the ' +
        'status route',
    }),
    priorProfession: z
      .object({ endedOn: z.iso.date(), profession: text(TEXT_MAX_LENGTH), workplace: text(TEXT_MAX_LENGTH) })
      .nullable()
      .meta({ description: '`null` without a prior profession' }),
    relatedMagistrats: z
      .array(
        z.object({
          firstName: text(TEXT_MAX_LENGTH),
          lastName: text(TEXT_MAX_LENGTH),
          relationship: text(TEXT_MAX_LENGTH).meta({ description: 'Free text' }),
        }),
      )
      .max(RELATED_MAGISTRATS_MAX)
      .meta({
        description: `The magistrats related to the candidate, ${RELATED_MAGISTRATS_MAX} at most: empty without any`,
      }),
    spouse: z
      .object({ profession: text(TEXT_MAX_LENGTH), workplace: text(TEXT_MAX_LENGTH) })
      .nullable()
      .meta({ description: '`null` without a spouse' }),
    status: z.enum(CANDIDATURE_STATUSES).meta({
      description:
        '- `SUBMITTED`: a deposit or a change\n' +
        '- `WITHDRAWN`: a withdrawal, taken even after the deadline of the appel. Of a candidature Fondation has, it ' +
        'is taken whatever became of the appel or the poste since, unless the nomination of the _Magistrat_ closed it ' +
        'before the day of the withdrawal (`CANDIDATURE_CLOSED`); of one it does not have, it is stored as withdrawn ' +
        'once checked like a deposit. It ' +
        'is final: a later deposit or change is refused (`CANDIDATURE_WITHDRAWN`), ' +
        'a new deposit takes a new identifier, and a later withdrawal is ignored (204), the first one keeping its date',
    }),
    submittedAt: z.iso.datetime({ offset: true }).meta({
      description: 'When the magistrat first deposited it on the site, the same at each sending',
    }),
    target: z.object({ id: text(100) }).meta({
      description:
        'The poste, the same at each sending: the `id` of one of the `target.juridictions` of the appel, for the head of ' +
        'that juridiction, or of one of its `target.postes`',
    }),
  }),
) {}

export class SendCandidatureRefusedDto extends createZodDto(
  z.object({
    ...errorAnswerShape,
    error: z
      .enum([
        'CANDIDATURE_MISMATCH',
        'UNKNOWN_APPEL',
        'UNKNOWN_MAGISTRAT',
        'UNKNOWN_TARGET',
        'DEADLINE_PASSED',
        'CANDIDATURE_WITHDRAWN',
        'CANDIDATURE_CLOSED',
        'MISSING_ATTACHMENT',
      ])
      .meta({
        description:
          '- `CANDIDATURE_MISMATCH` (400): a later sending names another appel, poste or _Magistrat_ than the ' +
          'candidature Fondation has: these never change\n' +
          '- `UNKNOWN_APPEL` (404): the appel is not in the list of the published appels, deleted or its publication ' +
          'put off since the site read it\n' +
          '- `UNKNOWN_MAGISTRAT` (404): no _Magistrat_ has this identifier\n' +
          '- `UNKNOWN_TARGET` (409): the appel no longer targets this poste\n' +
          '- `DEADLINE_PASSED` (409): a deposit or a change made after the deadline of the appel (`changedAt`, in ' +
          'Paris). Never for a withdrawal\n' +
          '- `CANDIDATURE_WITHDRAWN` (409): a deposit or a change of a withdrawn candidature: a withdrawal is final, ' +
          'a new deposit takes a new identifier\n' +
          '- `CANDIDATURE_CLOSED` (409): a withdrawal of a candidature closed by the nomination of the ' +
          '_Magistrat_, which the last LOLFI extraction dates after the day of the deposit Fondation has ' +
          '(`submittedAt`, in Paris) and before the day of the withdrawal (`changedAt`, in Paris), whatever the poste: ' +
          'a withdrawal made before or on the day of the nomination is taken, even once LOLFI knows the nomination ' +
          'or sent after it. Never for a deposit or a change, taken as before, nor for the withdrawal of an ' +
          'candidature Fondation does not have. A sending with another `submittedAt` replaces the stored one, ' +
          'like any correction from the site: the closure is then judged on that new day\n' +
          '- `MISSING_ATTACHMENT` (409): Fondation has not received the file a deposit or a change cites, or deleted ' +
          'it since, no candidature citing it 7 days after its reception (proposed): send the file, then the ' +
          'candidature again. Checked last, once the other refusals are ruled out, and never for an ' +
          'ignored sending. Never for a withdrawal either: citing a file Fondation has not received, it is stored ' +
          'with the file the candidature already had, if any',
      }),
  }),
) {}

export class SendAttachmentRefusedDto extends createZodDto(
  z.object({
    ...errorAnswerShape,
    error: z.enum(['FILE_TOO_LARGE', 'UNSUPPORTED_FORMAT']).meta({
      description:
        `- \`FILE_TOO_LARGE\` (413): the file is over ${CANDIDATURE_ATTACHMENT_MAX_BYTES} bytes (100 MiB), told ` +
        'by its `Content-Length` before Fondation reads it, or while it reads a body sent in chunks\n' +
        '- `UNSUPPORTED_FORMAT` (415): its `Content-Type` is none of the four the route takes, its first bytes are ' +
        'not those of the format it names, or it is empty. A PDF has its `%PDF-` header within its first ' +
        `${SIGNATURE_BYTES} bytes; a text has no NUL byte among them, unless it starts with a UTF-16 byte order mark`,
    }),
  }),
) {}

// What Nest answers before the candidature reaches Fondation's rules: never an `error`
export class InvalidCandidatureDto extends createZodDto(
  z.object({
    ...errorAnswerShape,
    errors: z
      .array(
        z.looseObject({
          code: z.string(),
          message: z.string(),
          path: z.array(z.union([z.string(), z.number()])),
        }),
      )
      .optional()
      .meta({ description: 'For the body only: each field that does not follow its schema' }),
    message: z.string().meta({
      description:
        '`Validation failed` for the body, `Validation failed (uuid is expected)` for the identifier',
    }),
  }),
) {}

export class ListCandidaturesDto extends createZodDto(
  z.object({
    /**
     * the `id` of `/postes`: the code of a juridiction or the id of a poste of the Cour de cassation, still targeted
     * by the appel or not
     */
    posteId: z.string().min(1).max(100),
    status: z.enum(CANDIDATURE_STATES).optional(),
  }),
) {}

export class WriteCandidatureSgCommentDto extends createZodDto(
  z.object({ comment: text(CANDIDATURE_SG_COMMENT_MAX_LENGTH) }),
) {}
