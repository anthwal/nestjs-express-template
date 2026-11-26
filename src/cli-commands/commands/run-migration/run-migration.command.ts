import { Injectable, Logger } from '@nestjs/common';
import { Command } from 'nest-commander';
import { SequelizeStorage, Umzug } from 'umzug';
import { ConnectionNames } from '../../../databases/connection-names';
import {
  ConnectionCommandOptions,
  ConnectionCommandRunner,
} from '../../runners/connection-command-runner/connection-command-runner';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';
import { MigrationLogger } from '../../loggers/migration-logger/migration-logger';

@Injectable()
@Command({
  name: 'migration:run',
  description: 'Runs all pending migrations',
})
export class RunMigrationCommand extends ConnectionCommandRunner {
  constructor(
    private readonly logger: Logger,
    private readonly connections: CommandConnectionService,
  ) {
    super();
  }

  public async run(
    passedParams: string[],
    options: ConnectionCommandOptions,
  ): Promise<void> {
    await this.runMigrations(options.connection);
  }

  /**
   * Runs all pending migrations of a connection
   * @param connectionName
   */
  public async runMigrations(
    connectionName: ConnectionNames = ConnectionNames.DefaultConnection,
  ) {
    const connectionConfig = this.connections.connectionConfig(connectionName);
    const connection = this.connections.connection(connectionName);

    const umzug = new Umzug({
      migrations: {
        glob: `${connectionConfig.migrationDirectory}/*.ts`,
        resolve: ({ name, path, context }) => {
          return {
            name,
            up: async () =>
              import(path as string).then((migration) =>
                migration.default.up(context, connection.Sequelize),
              ),
            down: async () =>
              import(path as string).then((migration) =>
                migration.default.down(context, connection.Sequelize),
              ),
          };
        },
      },
      context: connection.getQueryInterface(),
      storage: new SequelizeStorage({ sequelize: connection }),
      logger: new MigrationLogger(this.logger, RunMigrationCommand.name),
    });
    return umzug.up();
  }
}
