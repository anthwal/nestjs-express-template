import { Logger } from '@nestjs/common';
import { MigrationLogger } from './migration-logger';

describe('MigrationLogger', () => {
  const logger = {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };
  const migrationLogger = new MigrationLogger(
    logger as unknown as Logger,
    'RunMigrationCommand',
  );
  const message = { event: 'migrated', name: '20210822104616-Create' };

  it.each([
    ['info', 'log'],
    ['warn', 'warn'],
    ['error', 'error'],
    ['debug', 'debug'],
  ] as const)(
    'should forward umzug %s messages to logger.%s with the command context',
    (umzugLevel, loggerMethod) => {
      migrationLogger[umzugLevel](message);

      expect(logger[loggerMethod]).toHaveBeenCalledWith(
        message,
        'RunMigrationCommand',
      );
    },
  );
});
