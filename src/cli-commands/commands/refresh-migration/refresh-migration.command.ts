import { Injectable } from '@nestjs/common';
import { Command } from 'nest-commander';
import {
  ConnectionCommandOptions,
  ConnectionCommandRunner,
} from '../../runners/connection-command-runner/connection-command-runner';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';
import { RunMigrationCommand } from '../run-migration/run-migration.command';

@Injectable()
@Command({
  name: 'migration:refresh',
  description: 'Refresh all migrations',
})
export class RefreshMigrationCommand extends ConnectionCommandRunner {
  constructor(
    private readonly runMigrationCommand: RunMigrationCommand,
    private readonly connections: CommandConnectionService,
  ) {
    super();
  }

  public async run(
    passedParams: string[],
    options: ConnectionCommandOptions,
  ): Promise<void> {
    const queryInterface = this.connections
      .connection(options.connection)
      .getQueryInterface();
    await queryInterface.dropAllTables();
    await queryInterface.dropAllEnums();
    await this.runMigrationCommand.runMigrations(options.connection);
  }
}
