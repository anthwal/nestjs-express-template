import { Injectable, Logger } from '@nestjs/common';
import { Command, CommandRunner } from 'nest-commander';
import { ClientRepoService } from '../../../../auth/services/oauth/client-repo/client-repo.service';
import { $enum } from 'ts-enum-util';
import { GrantTypes } from '../../../../auth/grant-types/grant-type-implementation';
// @nest12-rollback: import { UseCls } from 'nestjs-cls';

@Injectable()
@Command({
  name: 'oauth:generate-client',
  arguments: '<name> <grantType>',
  description: 'Generate a new client id and secret',
  argsDescription: {
    name: 'Name of the client',
    grantType: `Type of the client (${$enum(GrantTypes).getValues().join(', ')})`,
  },
})
export class GenerateClientCommand extends CommandRunner {
  constructor(
    private readonly clientRepo: ClientRepoService,
    private logger: Logger,
  ) {
    super();
  }

  // @nest12-rollback: a second CLS context here would give this command a different id
  // than the one cli.ts opens for every command run.
  // @UseCls<[...args: any[]]>({
  //   generateId: true,
  //   idGenerator: () => crypto.randomUUID(),
  //   setup: (cls) => cls.set('type', 'COMMAND'),
  // })
  public async run([name, grantType]: string[]): Promise<void> {
    // nest-commander arguments have no "choices"; validated here like the former yargs choices.
    if (!$enum(GrantTypes).isValue(grantType)) {
      throw new Error(
        `Invalid grantType "${grantType}", choices: ${$enum(GrantTypes).getValues().join(', ')}`,
      );
    }

    this.logger.debug('Generating client', GenerateClientCommand.name);
    this.logger.debug(`Name provided: ${name}`, GenerateClientCommand.name);
    this.logger.debug(
      `Grant Type provided: ${grantType}`,
      GenerateClientCommand.name,
    );
    const client = await this.clientRepo.create(name, grantType);
    // @nest12-rollback: this.logger.log({ clientId: client.id, clientSecret: client.secret, grantType: client.grant_type }, …)
    // (the secret went into the logs, and with them to every log collector)
    this.logger.log(
      { clientId: client.id, grantType: client.grant_type },
      GenerateClientCommand.name,
    );
    // Shown once, as command output: not a log line
    process.stdout.write(
      `\nClient id:     ${client.id}\n` +
        (client.secret
          ? `Client secret: ${client.secret}\nStore the secret now: it is not shown again.\n\n`
          : 'No secret: PKCE clients are public.\n\n'),
    );
  }
}
