import { forwardRef, Module } from '@nestjs/common';
import { Command, CommandRunner } from 'nest-commander';

import { AdministrationModule } from '../../../administration/administration.module';
import { RegisterUserCliCommand } from '../../../administration/infrastructure/cli/register-user.cli';
import { UpdateTitresCliCommand } from '../../../administration/infrastructure/cli/update-titres.cli';
import { SimpleAuthModule } from '../../simple-auth.module';

@Command({
  name: 'user',
  subCommands: [RegisterUserCliCommand, UpdateTitresCliCommand],
})
export class AuthUserCliCommand extends CommandRunner {
  async run() {}
}

@Module({
  imports: [forwardRef(() => SimpleAuthModule), forwardRef(() => AdministrationModule)],
  providers: [AuthUserCliCommand, RegisterUserCliCommand, UpdateTitresCliCommand],
})
export class AuthCliModule {}
