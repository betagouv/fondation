import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema, TYPED_DATE_RANGE } from '../../../../../utils/date-only';
import { assertIsDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { FormationEnum } from '../../../../shared/formation.enum';
import { IssueProposition } from '../../../../shared/issue-proposition.enum';
import { canReadSession } from '../../../../shared/policies/session.policies';
import { isSecretariat, type RoleEnum } from '../../../../shared/role.enum';
import { TypeDeSaisineEnum } from '../../../../shared/type-de-saisine.enum';
import { sessionLabel } from '../../domain/session-label';
import { AffectationVersionFinder } from '../finders/affectation-version.finder';
import { SessionsRestitueesFinder } from '../finders/sessions-restituees.finder';

@Injectable()
export class DetailSessionQuery {
  constructor(
    private readonly db: Db,
    private readonly affectationVersionFinder: AffectationVersionFinder,
    private readonly sessionsRestitueesFinder: SessionsRestitueesFinder,
  ) {}

  @Transactional()
  async handle(query: { role: RoleEnum; sessionId: string }): Promise<DetailedSessionDto> {
    const optionalVersion = await this.affectationVersionFinder.last({
      sessionId: query.sessionId,
    });

    const session = await this.db.tx.session.findUnique({
      select: {
        archivedAt: true,
        date: true,
        formation: true,
        id: true,
        name: true,
        transparenceGds: {
          select: {
            dsjPresentationDate: true,
            dueDate: true,
            observationsClosingDate: true,
            posteStartDate: true,
          },
        },
        typeDeSaisine: true,
        validatedAt: true,

        _count: { select: { attachments: true } },

        affectationVersions: {
          select: {
            _count: { select: { affectations: true } },
          },
          where: { id: optionalVersion.optionalId },
        },
      } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: query.sessionId },
    });

    if (!session || !canReadSession(session, query)) throw new NotFoundException();

    const affectationsCount = session.affectationVersions[0]?._count.affectations ?? 0;
    const isDeletable = session._count.attachments === 0 && affectationsCount === 0;

    const remainingPropositionsCount = await this.sessionsRestitueesFinder.remainingPropositionsCount({
      sessionId: query.sessionId,
    });
    const isArchivable = !!session.validatedAt && !session.archivedAt && remainingPropositionsCount === 0;

    const formation = session.formation;
    const date = DateOnly.fromUtcDate(session.date);
    const secretariatDates = isSecretariat(query.role) ? session.transparenceGds : null;

    return {
      date: date.toJson(),
      dateRange: TYPED_DATE_RANGE,
      dsjPresentationDate:
        DateOnly.fromOptionalUtcDate(secretariatDates?.dsjPresentationDate)?.toJson() ?? null,
      dueDate: DateOnly.fromOptionalUtcDate(session.transparenceGds?.dueDate)?.toJson() ?? null,
      formation,
      id: session.id,
      isArchivable,
      isArchived: !!session.archivedAt,
      isDeletable,
      issues: IssueProposition.selectableIssues(formation),
      isValidated: session.validatedAt !== null,
      label: sessionLabel({ date, name: session.name }),
      name: session.name,
      observationsClosingDate: DateOnly.fromUtcDate(
        assertIsDefined(
          session.transparenceGds?.observationsClosingDate,
          `${session.id} no observation closing date`,
        ),
      ).toJson(),
      posteStartDate: DateOnly.fromOptionalUtcDate(secretariatDates?.posteStartDate)?.toJson() ?? null,
      typeDeSaisine: session.typeDeSaisine,
    };
  }
}

export class DetailedSessionDto extends createZodDto(
  z.object({
    date: dateOnlyJsonSchema,
    dateRange: z.object({ max: z.iso.date(), min: z.iso.date() }),
    dsjPresentationDate: dateOnlyJsonSchema.nullable(),
    dueDate: dateOnlyJsonSchema.nullable(),
    formation: z.enum(FormationEnum),
    id: z.string(),
    isArchivable: z.boolean(),
    isArchived: z.boolean(),
    isDeletable: z.boolean(),
    issues: z.array(
      z.object({
        commentRequired: z.boolean(),
        label: z.string(),
        value: z.enum(IssueProposition.enum),
      }),
    ),
    isValidated: z.boolean(),
    label: z.string(),
    name: z.string(),
    observationsClosingDate: dateOnlyJsonSchema,
    posteStartDate: dateOnlyJsonSchema.nullable(),
    typeDeSaisine: z.enum(TypeDeSaisineEnum),
  }),
) {}
