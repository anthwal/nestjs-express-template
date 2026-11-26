import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { GenerateClientCommand } from './generate-client.command';
import { ClientRepoService } from '../../../../auth/services/oauth/client-repo/client-repo.service';
import { GrantTypes } from '../../../../auth/grant-types/grant-type-implementation';
import { ClsModule } from 'nestjs-cls';

describe('GenerateClientCommand', () => {
  let command: GenerateClientCommand;
  const clientRepo = { create: jest.fn() };
  const logger = { log: jest.fn(), debug: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      // @UseCls needs an initialised ClsModule, as the CLI has after app.init()
      imports: [ClsModule.forRoot({ global: true })],
      providers: [
        GenerateClientCommand,
        { provide: ClientRepoService, useValue: clientRepo },
        { provide: Logger, useValue: logger },
      ],
    }).compile();
    await module.init();

    command = module.get<GenerateClientCommand>(GenerateClientCommand);
  });

  it('should create a client and log its credentials', async () => {
    clientRepo.create.mockResolvedValue({
      id: 'client-id',
      secret: 'client-secret',
      grant_type: GrantTypes.PKCE,
    });

    await command.run(['web', GrantTypes.PKCE]);

    expect(clientRepo.create).toHaveBeenCalledWith('web', GrantTypes.PKCE);
    expect(logger.log).toHaveBeenCalledWith(
      {
        clientId: 'client-id',
        clientSecret: 'client-secret',
        grantType: GrantTypes.PKCE,
      },
      'Client',
    );
  });

  it('should reject a grant type that is not one of the choices', async () => {
    await expect(command.run(['web', 'implicit'])).rejects.toThrow(
      'Invalid grantType "implicit", choices: password, pkce, authorization-code',
    );
    expect(clientRepo.create).not.toHaveBeenCalled();
  });
});
