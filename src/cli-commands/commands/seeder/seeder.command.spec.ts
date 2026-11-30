import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { SeederCommand } from './seeder.command';
import { Seeder } from '../../seeders/seeder';
import { ConnectionNames } from '../../../databases/connection-names';

const reporting = 'reporting' as ConnectionNames;

class DefaultSeeder extends Seeder {
  public seed = jest.fn().mockResolvedValue(true);
}

class ReportingSeeder extends Seeder {
  public readonly connection = reporting;
  public seed = jest.fn().mockResolvedValue(true);
}

describe('SeederCommand', () => {
  let command: SeederCommand;
  const seeders = {
    [DefaultSeeder.name]: new DefaultSeeder(),
    [ReportingSeeder.name]: new ReportingSeeder(),
  };
  const moduleRef = {
    get: jest.fn((seeder: { name: string }) => seeders[seeder.name]),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    SeederCommand.SeedMaps = [DefaultSeeder, ReportingSeeder];
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SeederCommand,
        { provide: ModuleRef, useValue: moduleRef },
        { provide: Logger, useValue: { log: jest.fn(), debug: jest.fn() } },
      ],
    }).compile();

    command = module.get<SeederCommand>(SeederCommand);
  });

  afterEach(() => {
    SeederCommand.SeedMaps = [];
  });

  it('should run every selected seeder when no connection is given', async () => {
    await command.run([], {});

    expect(seeders[DefaultSeeder.name].seed).toHaveBeenCalled();
    expect(seeders[ReportingSeeder.name].seed).toHaveBeenCalled();
  });

  it('should only run the seeders of the given connection', async () => {
    await command.run([], { connection: reporting });

    expect(seeders[DefaultSeeder.name].seed).not.toHaveBeenCalled();
    expect(seeders[ReportingSeeder.name].seed).toHaveBeenCalled();
  });

  it('should default seeders to the default connection', () => {
    expect(new DefaultSeeder().connection).toEqual(
      ConnectionNames.DefaultConnection,
    );
  });
});
