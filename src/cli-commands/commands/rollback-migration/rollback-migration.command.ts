import { Injectable, Logger } from '@nestjs/common';
import { Command, Option } from 'nest-commander';
import { SequelizeStorage, Umzug } from 'umzug';
import {
  ConnectionCommandOptions,
  ConnectionCommandRunner,
} from '../../runners/connection-command-runner/connection-command-runner';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';
import { MigrationLogger } from '../../loggers/migration-logger/migration-logger';

interface RollbackMigrationOptions extends ConnectionCommandOptions {
  till?: number;
}

@Injectable()
@Command({
  name: 'migration:rollback',
  description:
    'Roll back last migration or till the migration point provided as till',
})
export class RollbackMigrationCommand extends ConnectionCommandRunner {
  constructor(
    private readonly logger: Logger,
    private readonly connections: CommandConnectionService,
  ) {
    super();
  }

  @Option({
    flags: '--till <count>',
    description: 'Number of migrations to rollback',
  })
  protected parseTill(value: string): number {
    return Number(value);
  }

  public async run(
    passedParams: string[],
    options: RollbackMigrationOptions,
  ): Promise<void> {
    const connectionConfig = this.connections.connectionConfig(
      options.connection,
    );
    const connection = this.connections.connection(options.connection);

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
      logger: new MigrationLogger(this.logger, RollbackMigrationCommand.name),
    });
    await umzug.down({
      step: typeof options.till === 'number' ? options.till : 1,
    });
  }
}
