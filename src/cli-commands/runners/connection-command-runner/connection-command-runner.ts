import { InvalidArgumentError } from 'commander';
import { CommandRunner, Option } from 'nest-commander';
import { ConnectionNames } from '../../../databases/connection-names';

/**
 * Options of every command extending ConnectionCommandRunner
 */
export interface ConnectionCommandOptions {
  connection: ConnectionNames;
}

/**
 * Parses a --connection value. nest-commander installs the option parser with
 * argParser(), which replaces commander's own `choices` check, so it is enforced here;
 * InvalidArgumentError makes commander print the usage error and exit with code 1.
 * @param value
 */
export function parseConnectionName(value: string): ConnectionNames {
  const connections: string[] = Object.values(ConnectionNames);
  if (!connections.includes(value)) {
    throw new InvalidArgumentError(
      `Allowed choices are ${connections.join(', ')}.`,
    );
  }
  return value as ConnectionNames;
}

/**
 * Base for commands working on a database connection: adds the
 * `--connection <name>` option, defaulting to the default connection.
 */
export abstract class ConnectionCommandRunner extends CommandRunner {
  @Option({
    flags: '--connection <name>',
    description: 'Database connection to use',
    choices: Object.values(ConnectionNames),
    defaultValue: ConnectionNames.DefaultConnection,
  })
  protected parseConnection(value: string): ConnectionNames {
    return parseConnectionName(value);
  }
}
