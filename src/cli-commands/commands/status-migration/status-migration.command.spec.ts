import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import {
  migrationStatus,
  StatusMigrationCommand,
} from './status-migration.command';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';
import { ConnectionNames } from '../../../databases/connection-names';

describe('migrationStatus', () => {
  const files = [
    '20210101000000-A.ts',
    '20220101000000-B.ts',
    '20230101000000-C.ts',
  ];

  it('should list applied and pending migrations in name order', () => {
    expect(
      migrationStatus([...files].reverse(), ['20210101000000-A.ts']),
    ).toEqual({
      applied: ['20210101000000-A.ts'],
      pending: ['20220101000000-B.ts', '20230101000000-C.ts'],
      outOfOrder: [],
      missingFiles: [],
    });
  });

  it('should flag pending migrations older than the last applied one', () => {
    const status = migrationStatus(files, [
      '20230101000000-C.ts',
      '20210101000000-A.ts',
    ]);

    expect(status.applied).toEqual([
      '20210101000000-A.ts',
      '20230101000000-C.ts',
    ]);
    expect(status.pending).toEqual(['20220101000000-B.ts']);
    expect(status.outOfOrder).toEqual(['20220101000000-B.ts']);
  });

  it('should flag applied migrations whose file is gone', () => {
    const status = migrationStatus(files, [
      '20210101000000-A.ts',
      '20240101000000-Renamed.ts',
    ]);

    expect(status.missingFiles).toEqual(['20240101000000-Renamed.ts']);
    // everything pending is older than the last applied (missing) migration
    expect(status.outOfOrder).toEqual([
      '20220101000000-B.ts',
      '20230101000000-C.ts',
    ]);
  });

  it('should report everything as pending on a fresh database', () => {
    expect(migrationStatus(files, [])).toEqual({
      applied: [],
      pending: files,
      outOfOrder: [],
      missingFiles: [],
    });
  });
});

describe('StatusMigrationCommand', () => {
  let command: StatusMigrationCommand;
  const logger = { log: jest.fn(), warn: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatusMigrationCommand,
        { provide: Logger, useValue: logger },
        { provide: CommandConnectionService, useValue: {} },
      ],
    }).compile();

    command = module.get<StatusMigrationCommand>(StatusMigrationCommand);
  });

  it('should report the status of the selected connection', async () => {
    const status = migrationStatus(['20210101000000-A.ts'], []);
    const read = jest.spyOn(command, 'status').mockResolvedValue(status);
    const report = jest.spyOn(command, 'report');

    await command.run([], { connection: ConnectionNames.DefaultConnection });

    expect(read).toHaveBeenCalledWith(ConnectionNames.DefaultConnection);
    expect(report).toHaveBeenCalledWith(
      ConnectionNames.DefaultConnection,
      status,
    );
  });

  it('should log every migration and warn about out-of-order and missing ones', () => {
    command.report(
      'default',
      migrationStatus(
        ['20210101000000-A.ts', '20220101000000-B.ts'],
        ['20230101000000-Gone.ts', '20210101000000-A.ts'],
      ),
    );

    const context = StatusMigrationCommand.name;
    expect(logger.log.mock.calls).toEqual([
      ['Connection "default": 2 applied, 1 pending', context],
      ['Applied   20210101000000-A.ts', context],
      ['Applied   20230101000000-Gone.ts  (file missing)', context],
      ['Pending   20220101000000-B.ts  (out of order)', context],
    ]);
    expect(logger.warn).toHaveBeenCalledTimes(2);
    expect(logger.warn.mock.calls[0][0]).toContain(
      'older than the last applied one (20230101000000-Gone.ts)',
    );
    expect(logger.warn.mock.calls[1][0]).toContain('have no file');
    for (const [, warnContext] of logger.warn.mock.calls) {
      expect(warnContext).toEqual(context);
    }
  });

  it('should not warn when everything is in order', () => {
    command.report(
      'default',
      migrationStatus(['20210101000000-A.ts'], ['20210101000000-A.ts']),
    );

    expect(logger.warn).not.toHaveBeenCalled();
  });
});
