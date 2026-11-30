import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { RollbackMigrationCommand } from './rollback-migration.command';
import { CommandConnectionService } from '../../services/command-connection/command-connection.service';

class TestRollbackMigrationCommand extends RollbackMigrationCommand {
  public till(value: string): number {
    return this.parseTill(value);
  }
}

describe('RollbackMigrationCommand', () => {
  let command: TestRollbackMigrationCommand;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TestRollbackMigrationCommand,
        Logger,
        { provide: CommandConnectionService, useValue: {} },
      ],
    }).compile();

    command = module.get(TestRollbackMigrationCommand);
  });

  it('should parse --till as a number of migrations', () => {
    expect(command.till('3')).toEqual(3);
  });
});
