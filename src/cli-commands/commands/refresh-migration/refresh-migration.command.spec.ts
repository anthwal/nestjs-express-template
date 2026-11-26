import { Test, TestingModule } from '@nestjs/testing';
import { RefreshMigrationCommand } from './refresh-migration.command';
import { RunMigrationCommand } from '../run-migration/run-migration.command';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';
import { ConnectionNames } from '../../../databases/connection-names';

describe('RefreshMigrationCommand', () => {
  let command: RefreshMigrationCommand;
  const queryInterface = {
    dropAllTables: jest.fn(),
    dropAllEnums: jest.fn(),
  };
  const connections = {
    connection: jest.fn(() => ({ getQueryInterface: () => queryInterface })),
  };
  const runMigrationCommand = { runMigrations: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefreshMigrationCommand,
        { provide: RunMigrationCommand, useValue: runMigrationCommand },
        { provide: CommandConnectionService, useValue: connections },
      ],
    }).compile();

    command = module.get<RefreshMigrationCommand>(RefreshMigrationCommand);
  });

  it('should drop all tables and enums of the selected connection, then re-run its migrations', async () => {
    await command.run([], { connection: ConnectionNames.DefaultConnection });

    expect(connections.connection).toHaveBeenCalledWith(
      ConnectionNames.DefaultConnection,
    );
    expect(queryInterface.dropAllTables).toHaveBeenCalled();
    expect(queryInterface.dropAllEnums).toHaveBeenCalled();
    expect(runMigrationCommand.runMigrations).toHaveBeenCalledWith(
      ConnectionNames.DefaultConnection,
    );
  });
});
