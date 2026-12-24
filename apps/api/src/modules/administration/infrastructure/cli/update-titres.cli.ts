import { readFile } from 'node:fs/promises';

import { Logger } from '@nestjs/common';
import { CommandRunner, Option, SubCommand } from 'nest-commander';

import { isDefined } from '../../../../utils/is-defined';
import { AdministrationService } from '../../administration.service';

@SubCommand({ name: 'titres' })
export class UpdateTitresCliCommand extends CommandRunner {
  private readonly logger = new Logger(UpdateTitresCliCommand.name);

  constructor(private readonly administration: AdministrationService) {
    super();
  }

  async run(_inputs: string[], options: { file: string }) {
    const content = await readFile(options.file, 'utf-8');
    const entries = content
      .split('\n')
      .map((line) => {
        const [lastName, titre] = line.trim().split(',');
        const trimmedLastName = lastName?.trim();
        if (!trimmedLastName) return undefined;

        return {
          lastName: trimmedLastName,
          titre: titre?.trim() || null,
        };
      })
      .filter(isDefined);

    const { notFound, updatedCount } = await this.administration.batchUpdateTitres(entries);

    for (const lastName of notFound) {
      this.logger.warn(`User not found: ${lastName}`);
    }

    this.logger.log(`Updated ${updatedCount} / ${entries.length}`);
  }

  @Option({
    description: `the CSV file in the "<last_name>,<titre>" format`,
    flags: '-f, --file <file>',
    name: 'file',
  })
  parseFile(file: string): string {
    return file;
  }
}
