import { Injectable } from '@nestjs/common';

import { Db } from '../../../framework/database';
import { formationToMembreRole } from '../../../shared/formation-to-membre-role';
import { FormationEnum } from '../../../shared/formation.enum';
import { UserStatus, userStatusOf } from '../../../shared/user-status.enum';

@Injectable()
export class InternalFindMembresByFullNameQuery {
  constructor(private readonly db: Db) {}

  async handle(query: {
    formation: FormationEnum | undefined;
    fullNames: readonly string[];
  }): Promise<FoundMembreByFullName[]> {
    const roles = formationToMembreRole(query.formation);

    const queriedFullNames = new Map<string, string>(query.fullNames.map((x) => [x.trim().toLowerCase(), x]));

    const rapporteurFullNames = Array.from(queriedFullNames.keys());

    // TypedSQL does not support array variables
    const membres = await this.db.tx.$queryRaw<
      (Omit<FoundMembreByFullName, 'status'> & { deactivatedAt: Date | null })[]
    >`
      SELECT
        id,
        LOWER(last_name || ' ' || first_name) AS "fullName",
        last_name AS "lastName",
        first_name AS "firstName",
        deactivated_at AS "deactivatedAt"
      FROM identity_and_access_context.users
      WHERE (
        LOWER(last_name || ' ' || first_name) = ANY(${rapporteurFullNames}::TEXT[])
        AND "role" = ANY(${roles})
      );
    `;

    return membres.map(({ deactivatedAt, ...membre }) => {
      const queriedFullName = queriedFullNames.get(membre.fullName);
      return {
        ...membre,
        fullName: queriedFullName ?? membre.fullName,
        status: userStatusOf({ deactivatedAt }),
      };
    });
  }
}

type FoundMembreByFullName = {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
};
