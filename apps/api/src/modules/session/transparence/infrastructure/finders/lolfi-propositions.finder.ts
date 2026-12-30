import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { DateOnly } from '../../../../../utils/date-only';
import { assertIsDefined } from '../../../../../utils/is-defined';
import { IngestService } from '../../../../ingest/infrastructure/ingest.service';
import { FormationEnum } from '../../../../shared/formation.enum';
import { LolfiTransparenceProposition } from '../../domain/transparence-proposition';

@Injectable()
export class LolfiTransparencePropositionsFinder {
  constructor(
    @Inject(forwardRef(() => IngestService))
    private readonly ingest: IngestService,
  ) {}

  async find(sessionId: number): Promise<Record<FormationEnum, { items: LolfiTransparenceProposition[] }>> {
    const { items: lolfiPropositions } = await this.ingest.internalDetailsLolfiSession(sessionId);

    const parquet: LolfiTransparenceProposition[] = [];
    const siege: LolfiTransparenceProposition[] = [];

    for (const lolfiProposition of lolfiPropositions) {
      const proposition: LolfiTransparenceProposition = {
        propositionNumber: NaN,
        externalId: lolfiProposition.externalId,
        name: lolfiProposition.magistrat.name,
        biography: lolfiProposition.magistrat.biography,
        birthDate: DateOnly.fromOptionalUtcDate(lolfiProposition.magistrat.birthDate),
        careerInformation: null,
        currentPoste: capitalize(lolfiProposition.magistrat.currentPoste ?? ''),
        grade: assertIsDefined(lolfiProposition.magistrat.grade, 'Magistrat LOLFI has no grade'),
        lastPosteDate: DateOnly.fromOptionalUtcDate(lolfiProposition.lastPosteDate),
        lastRankingDate: DateOnly.fromOptionalUtcDate(lolfiProposition.lastRankingDate),
        rank: lolfiProposition.rank,
        targetedGrade: lolfiProposition.targetedGrade,
        targetedPoste: capitalize(
          assertIsDefined(lolfiProposition.targetedPoste, 'Magistrat LOLFI has not targeted poste'),
        ),

        priorities: lolfiProposition.priorities,

        detectedMagistratId: lolfiProposition.magistrat.id,
        sortableTargetedGrade: lolfiProposition.sortableTargetedGrade,
        detectedTargetedFonctionId: lolfiProposition.detectedTargetedFonctionId,
        detectedTargetedPosteId: lolfiProposition.detectedTargetedPosteId,
        detectedJuridictionId: lolfiProposition.detectedJuridictionId,
      };

      if (lolfiProposition.formation === 'PARQUET') {
        proposition.propositionNumber = parquet.length + 1;
        parquet.push(proposition);
      } else {
        proposition.propositionNumber = siege.length + 1;
        siege.push(proposition);
      }
    }

    return {
      ['PARQUET']: { items: parquet },
      ['SIEGE']: { items: siege },
    };
  }
}

function capitalize(input: string): string {
  return input[0]?.toUpperCase() + input.slice(1);
}
