import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { RunMigrationCommand } from './run-migration.command';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';
import { ConnectionNames } from '../../../databases/connection-names';

describe('RunMigrationCommand', () => {
  let command: RunMigrationCommand;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RunMigrationCommand,
        Logger,
        { provide: CommandConnectionService, useValue: {} },
      ],
    }).compile();

    command = module.get<RunMigrationCommand>(RunMigrationCommand);
  });

  it('should run the migrations of the selected connection', async () => {
    const runMigrations = jest
      .spyOn(command, 'runMigrations')
      .mockResolvedValue([]);

    await command.run([], { connection: ConnectionNames.DefaultConnection });

    expect(runMigrations).toHaveBeenCalledWith(
      ConnectionNames.DefaultConnection,
    );
  });
});
