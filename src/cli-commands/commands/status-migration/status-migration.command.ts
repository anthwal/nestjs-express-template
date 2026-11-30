import { Injectable, Logger } from '@nestjs/common';
import { Command } from 'nest-commander';
import { SequelizeStorage, Umzug } from 'umzug';
import { ConnectionNames } from '../../../databases/connection-names';
import {
  ConnectionCommandOptions,
  ConnectionCommandRunner,
} from '../../runners/connection-command-runner/connection-command-runner';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';

export interface MigrationStatus {
  /** Recorded as run in the migration table, in name (= timestamp) order */
  applied: string[];
  /** Migration files not run yet, in the order migration:run applies them */
  pending: string[];
  /** Pending migrations that sort before the last applied one */
  outOfOrder: string[];
  /** Recorded as run, but their file is gone (renamed or deleted) */
  missingFiles: string[];
}

/**
 * Compares the migration files with the migrations recorded as run. Names start with their creation
 * timestamp, so name order is the order migration:run applies them in.
 * @param files names of the migration files
 * @param applied names recorded in the migration table
 */
export function migrationStatus(
  files: string[],
  applied: string[],
): MigrationStatus {
  const appliedSet = new Set(applied);
  const fileSet = new Set(files);
  const sortedApplied = [...applied].sort();
  const lastApplied = sortedApplied.at(-1);
  const pending = files.filter((file) => !appliedSet.has(file)).sort();

  return {
    applied: sortedApplied,
    pending,
    outOfOrder:
      lastApplied === undefined
        ? []
        : pending.filter((migration) => migration < lastApplied),
    missingFiles: sortedApplied.filter((migration) => !fileSet.has(migration)),
  };
}

@Injectable()
@Command({
  name: 'migration:status',
  description:
    'Lists applied and pending migrations, and flags pending ones older than the last applied',
})
export class StatusMigrationCommand extends ConnectionCommandRunner {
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
    const connectionName = options.connection;
    this.report(connectionName, await this.status(connectionName));
  }

  /**
   * Reads the migration files and the migration table of a connection. Runs nothing.
   * @param connectionName
   */
  public async status(
    connectionName: ConnectionNames = ConnectionNames.DefaultConnection,
  ): Promise<MigrationStatus> {
    const connectionConfig = this.connections.connectionConfig(connectionName);
    const connection = this.connections.connection(connectionName);
    const context = connection.getQueryInterface();
    const storage = new SequelizeStorage({ sequelize: connection });

    const umzug = new Umzug({
      migrations: {
        glob: `${connectionConfig.migrationDirectory}/*.ts`,
        // Only the names are needed: this command never runs a migration
        resolve: ({ name }) => ({
          name,
          up: () =>
            Promise.reject(new Error('migration:status runs no migrations')),
        }),
      },
      context,
      storage,
      logger: undefined,
    });

    const [executed, pending, applied] = await Promise.all([
      umzug.executed(),
      umzug.pending(),
      storage.executed(),
    ]);
    const files = [...executed, ...pending].map((migration) => migration.name);

    return migrationStatus(files, applied);
  }

  /**
   * Logs the status, with a warning for each kind of problem
   * @param connectionName
   * @param status
   */
  public report(connectionName: string, status: MigrationStatus): void {
    const context = StatusMigrationCommand.name;
    const outOfOrder = new Set(status.outOfOrder);
    const missingFiles = new Set(status.missingFiles);

    this.logger.log(
      `Connection "${connectionName}": ${status.applied.length} applied, ${status.pending.length} pending`,
      context,
    );
    for (const migration of status.applied) {
      this.logger.log(
        `Applied   ${migration}${missingFiles.has(migration) ? '  (file missing)' : ''}`,
        context,
      );
    }
    for (const migration of status.pending) {
      this.logger.log(
        `Pending   ${migration}${outOfOrder.has(migration) ? '  (out of order)' : ''}`,
        context,
      );
    }

    if (status.outOfOrder.length) {
      this.logger.warn(
        `${status.outOfOrder.length} pending migration(s) are older than the last applied one (${status.applied.at(-1)}). ` +
          'migration:run will apply them after the newer ones: check they do not depend on or conflict with those.',
        context,
      );
    }
    if (status.missingFiles.length) {
      this.logger.warn(
        `${status.missingFiles.length} applied migration(s) have no file. ` +
          'They cannot be rolled back: restore the file, or check whether it was renamed.',
        context,
      );
    }
  }
}
