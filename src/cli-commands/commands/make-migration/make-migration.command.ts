import { Injectable, Logger } from '@nestjs/common';
import { Command } from 'nest-commander';
import { join } from 'path';
import { Umzug } from 'umzug';
import { readFileSync } from 'fs';
import {
  ConnectionCommandOptions,
  ConnectionCommandRunner,
} from '../../runners/connection-command-runner/connection-command-runner';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';
import { MigrationLogger } from '../../loggers/migration-logger/migration-logger';

@Injectable()
@Command({
  name: 'migration:make',
  arguments: '<name>',
  description: 'Generates migration stub',
  argsDescription: { name: 'The name of migration file' },
})
export class MakeMigrationCommand extends ConnectionCommandRunner {
  constructor(
    private readonly logger: Logger,
    private readonly connections: CommandConnectionService,
  ) {
    super();
  }

  public async run(
    [name]: string[],
    options: ConnectionCommandOptions,
  ): Promise<void> {
    const stubFileContents: string = readFileSync(
      join(
        process.cwd(),
        'src',
        'cli-commands',
        'commands',
        'make-migration',
        'migration.stub',
      ),
    ).toString('utf-8');
    const connectionConfig = this.connections.connectionConfig(
      options.connection,
    );
    const umzug = new Umzug({
      migrations: {
        glob: `${connectionConfig.migrationDirectory}/*.ts`,
      },
      create: {
        template: (filepath) => [[filepath, stubFileContents]],
      },
      logger: new MigrationLogger(this.logger, MakeMigrationCommand.name),
    });

    const prefix = new Intl.DateTimeFormat('en', {
      month: '2-digit',
      year: 'numeric',
      second: '2-digit',
      day: '2-digit',
      minute: '2-digit',
      hour: '2-digit',
    })
      .formatToParts(new Date())
      .reduce<string[]>(
        (dateFormat, formatPart) => {
          let index: number;
          switch (formatPart.type) {
            case 'year':
              index = 0;
              break;
            case 'month':
              index = 1;
              break;
            case 'day':
              index = 2;
              break;
            case 'hour':
              index = 3;
              break;
            case 'minute':
              index = 4;
              break;
            case 'second':
              index = 5;
              break;
            default:
              return dateFormat;
          }
          dateFormat[index] = formatPart.value;
          return dateFormat;
        },
        Array.from<string>({ length: 6 }),
      )
      .join('');

    await umzug.create({ name: `${prefix}-${name}.ts`, prefix: 'NONE' });
  }
}
