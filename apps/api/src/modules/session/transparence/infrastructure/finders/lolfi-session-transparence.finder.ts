import { Injectable, Logger } from '@nestjs/common';
import { format } from 'date-fns';

import { DateOnly } from '../../../../../utils/date-only';
import { FormationEnum } from '../../../../shared/formation.enum';
import { SessionTransparence } from '../../domain/session-transparence';
import { SessionTransparenceRepository } from '../repositories/session-transparence.repository';

import { LolfiTransparencePropositionsFinder } from './lolfi-propositions.finder';

@Injectable()
export class LolfiSessionTransparenceFinder {
  private readonly logger = new Logger(LolfiSessionTransparenceFinder.name);

  constructor(
    private readonly sessions: SessionTransparenceRepository,
    private readonly lolfiTransparencePropositions: LolfiTransparencePropositionsFinder,
  ) {}

  async find(props: {
    id: number;
    name: string | null;
    creationDate: DateOnly;
  }): Promise<SessionTransparence[]> {
    const sessions = await this.sessions.findByLolfiSessionId(props.id);
    const propositions = await this.lolfiTransparencePropositions.find(props.id);

    const output: SessionTransparence[] = [];
    for (const formation of Object.values(FormationEnum)) {
      const existingSession = sessions[formation];
      if (existingSession && !existingSession.isIngestable) {
        this.logger.warn(
          `lolfi session ${props.id} skipped on formation ${formation}: ${existingSession.reason}`,
        );
        continue;
      }

      const session =
        existingSession?.session ??
        SessionTransparence.create({
          date: props.creationDate,
          formation,
          lolfiSessionId: props.id,
          name:
            props.name ?? `Transparence du ${format(props.creationDate.toLocalStartOfDay(), 'dd/MM/yyyy')}`,
          typeDeSaisine: 'TRANSPARENCE_GDS',

          dueDate: null,
          observationClosingDate: null,
          posteStartDate: null,
        });

      if (propositions[formation].items.length === 0) continue;
      session.associateLolfiPropositions({
        propositions: propositions[formation].items,
      });

      output.push(session);
    }

    return output;
  }
}
