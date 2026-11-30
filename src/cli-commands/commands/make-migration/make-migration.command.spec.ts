import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MakeMigrationCommand } from './make-migration.command';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';
import { ConnectionNames } from '../../../databases/connection-names';

describe('MakeMigrationCommand', () => {
  let command: MakeMigrationCommand;
  let migrationDirectory: string;
  const connections = { connectionConfig: jest.fn() };

  beforeEach(async () => {
    migrationDirectory = mkdtempSync(join(tmpdir(), 'migrations-'));
    // umzug infers the target folder from the existing migrations
    writeFileSync(join(migrationDirectory, '20000101000000-Existing.ts'), '');
    connections.connectionConfig.mockReturnValue({ migrationDirectory });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MakeMigrationCommand,
        // the app's Logger is LoggingService, which umzug also calls info() on
        {
          provide: Logger,
          useValue: { log: jest.fn(), debug: jest.fn(), info: jest.fn() },
        },
        { provide: CommandConnectionService, useValue: connections },
      ],
    }).compile();

    command = module.get<MakeMigrationCommand>(MakeMigrationCommand);
  });

  afterEach(() => rmSync(migrationDirectory, { recursive: true }));

  it('should create a timestamped migration from the stub in the connection migration directory', async () => {
    await command.run(['CreateTestTable'], {
      connection: ConnectionNames.DefaultConnection,
    });

    const created = readdirSync(migrationDirectory).find((file) =>
      file.endsWith('-CreateTestTable.ts'),
    );
    expect(created).toMatch(/^\d{14}-CreateTestTable\.ts$/);
    expect(
      readFileSync(join(migrationDirectory, created as string), 'utf-8'),
    ).toEqual(
      readFileSync(
        join(
          process.cwd(),
          'src',
          'cli-commands',
          'commands',
          'make-migration',
          'migration.stub',
        ),
        'utf-8',
      ),
    );
    expect(connections.connectionConfig).toHaveBeenCalledWith(
      ConnectionNames.DefaultConnection,
    );
  });
});
