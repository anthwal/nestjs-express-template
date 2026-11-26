import { Test, TestingModule } from '@nestjs/testing';
import { ModuleRef } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { getConnectionToken } from '@nestjs/sequelize';
import { CommandConnectionService } from './command-connection.service';
import { ConnectionNames } from '../../../databases/connection-names';

describe('CommandConnectionService', () => {
  let service: CommandConnectionService;
  const moduleRef = { get: jest.fn() };
  const configService = { getOrThrow: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommandConnectionService,
        { provide: ModuleRef, useValue: moduleRef },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<CommandConnectionService>(CommandConnectionService);
  });

  it('should resolve the connection registered under the connection token', () => {
    const connection = {};
    moduleRef.get.mockReturnValue(connection);

    expect(service.connection(ConnectionNames.DefaultConnection)).toBe(
      connection,
    );
    expect(moduleRef.get).toHaveBeenCalledWith(
      getConnectionToken(ConnectionNames.DefaultConnection),
      { strict: false },
    );
  });

  it('should return the configuration of the named connection', () => {
    const defaultConfig = { migrationDirectory: 'migrations' };
    configService.getOrThrow.mockReturnValue({
      [ConnectionNames.DefaultConnection]: defaultConfig,
    });

    expect(service.connectionConfig(ConnectionNames.DefaultConnection)).toBe(
      defaultConfig,
    );
    expect(configService.getOrThrow).toHaveBeenCalledWith('databases');
  });
});
