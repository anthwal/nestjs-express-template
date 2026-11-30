import { InvalidArgumentError } from 'commander';
import {
  ConnectionCommandRunner,
  parseConnectionName,
} from './connection-command-runner';
import { ConnectionNames } from '../../../databases/connection-names';

class TestConnectionCommand extends ConnectionCommandRunner {
  public async run(): Promise<void> {}

  public parse(value: string): ConnectionNames {
    return this.parseConnection(value);
  }
}

describe('ConnectionCommandRunner', () => {
  it('should accept a configured connection name', () => {
    expect(
      new TestConnectionCommand().parse(ConnectionNames.DefaultConnection),
    ).toEqual(ConnectionNames.DefaultConnection);
  });

  it('should reject an unknown connection as an invalid commander argument', () => {
    expect(() => parseConnectionName('reporting')).toThrow(
      InvalidArgumentError,
    );
    expect(() => parseConnectionName('reporting')).toThrow(
      `Allowed choices are ${Object.values(ConnectionNames).join(', ')}.`,
    );
  });
});
