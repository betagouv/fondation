import { Logger, Module } from '@nestjs/common';
import { Command, CommandRunner } from 'nest-commander';

import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { purgedBefore } from '../domain/action-log-period';

@Command({
  description: 'deletes the lines of the action log older than its retention',
  name: 'action-log-purge',
})
export class ActionLogPurgeCommand extends CommandRunner {
  private readonly logger = new Logger(ActionLogPurgeCommand.name);

  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {
    super();
  }

  async run(): Promise<void> {
    const { count } = await this.db.tx.actionLog.deleteMany({
      where: { at: { lt: purgedBefore(this.clock.now()) } },
    });

    this.logger.log(`Deleted ${count} lines of the action log`);
  }
}

@Module({ providers: [ActionLogPurgeCommand] })
export class ActionLogPurgeCliModule {}
