import { Injectable, Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { Command, CommandRunner, Option } from 'nest-commander';
import { Seeder, SeederConstruct } from '../../seeders/seeder';
import { ConnectionNames } from '../../../databases/connection-names';
import { parseConnectionName } from '../../runners/connection-command-runner/connection-command-runner';

interface ToSeedActions {
  all: boolean;
}

interface SeederCommandOptions extends Partial<ToSeedActions> {
  connection?: ConnectionNames;
}

const AllowedKeys: (keyof ToSeedActions)[] = ['all'];

const InputSeedersMapping: Record<keyof ToSeedActions, SeederConstruct[]> = {
  all: [],
};

@Injectable()
@Command({
  name: 'seeder:seed',
  description: 'Seed database',
})
export class SeederCommand extends CommandRunner {
  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly log: Logger,
  ) {
    super();
  }

  static SeedMaps: SeederConstruct[] = [];

  @Option({
    flags: '--all',
    description: 'Seeds everything',
    defaultValue: false,
  })
  protected parseAll(): boolean {
    return true;
  }

  @Option({
    flags: '--connection <name>',
    description:
      'Only run the selected seeders that write to this connection (default: all)',
    choices: Object.values(ConnectionNames),
  })
  protected parseConnection(value: string): ConnectionNames {
    return parseConnectionName(value);
  }

  public async run(
    passedParams: string[],
    options: SeederCommandOptions,
  ): Promise<void> {
    this.attachSeedersAsPerInputs(options);
    for (const seeder of SeederCommand.SeedMaps) {
      const seederInstance = this.moduleRef.get<Seeder>(seeder);
      if (
        options.connection &&
        seederInstance.connection !== options.connection
      ) {
        this.log.debug(
          `Skipping ${seeder.name}, it seeds connection ${String(seederInstance.connection)}`,
          SeederCommand.name,
        );
        continue;
      }
      this.log.log(`Seeding for ${seeder.name}`, SeederCommand.name);
      await seederInstance.seed();
      this.log.log(`Seeding completed for ${seeder.name}`, SeederCommand.name);
    }
  }

  protected attachSeedersAsPerInputs(inputs: SeederCommandOptions) {
    for (const [key, value] of Object.entries(inputs) as [
      keyof ToSeedActions,
      boolean,
    ][]) {
      if (!AllowedKeys.includes(key)) {
        continue;
      }

      this.log.debug(
        `The value for input ${key} is ${value}`,
        SeederCommand.name,
      );
      if (value) {
        this.log.debug(
          `since value for input ${key} is ${value} hence adding following seeders ${InputSeedersMapping[
            key
          ]
            .map((seeder) => seeder.name)
            .join(',')}`,
          SeederCommand.name,
        );
        SeederCommand.SeedMaps.push(...InputSeedersMapping[key]);
      }
    }
  }
}
