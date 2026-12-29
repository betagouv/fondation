import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { assertIsDefined, isDefined } from '../../../../../utils/is-defined';
import { dateToTimeOnly } from '../../../../../utils/time-only';
import { Db } from '../../../../framework/database';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { TypeDeSaisineEnum } from '../../../../shared/type-de-saisine.enum';
import { DocNominationFileOutcomeEnum } from '../../../shared/domain/doc-nomination-file-outcome';
import { ordreDuJourContentOf } from '../../../shared/infrastructure/ordre-du-jour-content';
import {
  NoticeDeRestitutionRenderContext,
  NoticeDeRestitutionRenderer,
} from '../services/renderers/notice-de-restitution.renderer';

@Injectable()
export class FindNoticeDeRestitutionDocumentQuery {
  constructor(
    private readonly db: Db,
    private readonly noticeDeRestitutionRenderer: NoticeDeRestitutionRenderer,
  ) {}

  @Transactional()
  async handle(query: { id: string; forceNew?: boolean }): Promise<string> {
    if (!query.forceNew) {
      const noticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
        where: { id: query.id },
        select: { html: true } satisfies Prisma.NoticeDeRestitutionSelect,
      });

      if (!noticeDeRestitution) throw new NotFoundException();
      if (noticeDeRestitution.html) return noticeDeRestitution.html;
    }

    const noticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
      where: { id: query.id },
      select: {
        date: true,
        hasRenunciation: true,
        id: true,
        justiceDepartmentContactName: true,

        nominationFiles: {
          select: {
            ordreDuJourId: true,
            number: true,
            name: true,
            targetedGrade: true,
            targetedPosition: true,
            outcome: true,
            outcomeComment: true,
            sessionId: true,
            sessionName: true,
          },
        },

        ordresDuJour: {
          select: {
            ordreDuJourId: true,
            comment: true,
            ordreDuJour: {
              select: {
                formation: true,
                sessionId: true,
                sessionName: true,
                versions: {
                  take: 2,
                  orderBy: { version: 'desc' },
                  select: {
                    presidentDeSeanceFirstName: true,
                    presidentDeSeanceId: true,
                    presidentDeSeanceLastName: true,
                    status: true,
                  },
                },
              },
            },
          },
        },

        secretaireDeSeanceFirstName: true,

        secretaireDeSeanceLastName: true,
        time: true,
      } satisfies Prisma.NoticeDeRestitutionSelect,
    });

    if (!noticeDeRestitution) throw new NotFoundException();

    const sessions: NoticeDeRestitutionRenderContext['sessions'] = Map.groupBy(
      noticeDeRestitution.ordresDuJour,
      ({ ordreDuJour }) => ordreDuJour.sessionId,
    )
      .values()
      .map((sessionOrdresDuJour) => {
        const { ordreDuJour } = assertIsDefined(
          sessionOrdresDuJour.find(({ ordreDuJour }) => isDefined(ordreDuJour)),
          `unknown ordre du jour`,
        );
        const { sessionId, sessionName, formation } = ordreDuJour;

        const ordresDuJour = Map.groupBy(sessionOrdresDuJour, ({ ordreDuJour }) => {
          const { presidentDeSeanceFirstName, presidentDeSeanceId, presidentDeSeanceLastName } =
            presidentDeSeanceOf(ordreDuJour);
          return presidentDeSeanceId || `${presidentDeSeanceFirstName}|${presidentDeSeanceLastName}`;
        })
          .values()
          .map((group) => {
            const ordreDuJourIds = new Set(group.map((a) => a.ordreDuJourId));
            const nominationFiles = noticeDeRestitution.nominationFiles.filter(
              (f): f is typeof f & { targetedPosition: string; outcome: DocNominationFileOutcomeEnum } =>
                ordreDuJourIds.has(f.ordreDuJourId) && isDefined(f.targetedPosition) && isDefined(f.outcome),
            );

            const { ordreDuJour: firstOrdreDuJour } = assertIsDefined(
              group.find(({ ordreDuJour }) => isDefined(ordreDuJour)),
              `unknown ordre du jour`,
            );
            const { presidentDeSeanceFirstName, presidentDeSeanceLastName } =
              presidentDeSeanceOf(firstOrdreDuJour);

            return {
              nominationFiles,
              presidentDeSeance: {
                firstName: presidentDeSeanceFirstName,
                lastName: presidentDeSeanceLastName,
              },
              comments: group.map(({ comment }) => comment),
            };
          })
          .toArray();

        return {
          ordresDuJour,
          id: sessionId,
          name: sessionName,
          // TODO: change when other are available
          typeDeSaisine: TypeDeSaisineEnum.TRANSPARENCE_GDS,
          formation: prismaFormationEnumToFormationEnum(formation),
        };
      })
      .toArray();

    const html = this.noticeDeRestitutionRenderer.html({
      date: DateOnly.fromUtcDate(noticeDeRestitution.date),
      formation: sessions[0]!.formation,
      hasRenunciation: noticeDeRestitution.hasRenunciation,
      justiceContactName: noticeDeRestitution.justiceDepartmentContactName,
      secretaireDeSeance: {
        firstName: noticeDeRestitution.secretaireDeSeanceFirstName,
        lastName: noticeDeRestitution.secretaireDeSeanceLastName,
      },
      sessions,
      time: dateToTimeOnly(noticeDeRestitution.time),
      typeDeSaisine: sessions[0]!.typeDeSaisine,
    });

    await this.db.tx.noticeDeRestitution.update({
      where: { id: query.id },
      data: { html },
    });

    return html;
  }
}

function presidentDeSeanceOf(ordreDuJour: {
  versions: {
    presidentDeSeanceFirstName: string;
    presidentDeSeanceId: string | null;
    presidentDeSeanceLastName: string;
    status: 'DRAFT' | 'VALIDATED';
  }[];
}) {
  return assertIsDefined(ordreDuJourContentOf(ordreDuJour.versions), 'unknown ordre du jour version');
}
