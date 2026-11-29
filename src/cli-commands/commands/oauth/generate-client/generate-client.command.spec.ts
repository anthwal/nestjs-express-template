import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { GenerateClientCommand } from './generate-client.command';
import { ClientRepoService } from '../../../../auth/services/oauth/client-repo/client-repo.service';
import { GrantTypes } from '../../../../auth/grant-types/grant-type-implementation';

describe('GenerateClientCommand', () => {
  let command: GenerateClientCommand;
  const clientRepo = { create: jest.fn() };
  const logger = { log: jest.fn(), debug: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GenerateClientCommand,
        { provide: ClientRepoService, useValue: clientRepo },
        { provide: Logger, useValue: logger },
      ],
    }).compile();

    command = module.get<GenerateClientCommand>(GenerateClientCommand);
  });

  it('should log the client without its secret and show the secret once as command output', async () => {
    const write = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    clientRepo.create.mockResolvedValue({
      id: 'client-id',
      secret: 'client-secret',
      grant_type: GrantTypes.ImplicitPassword,
    });

    await command.run(['web', GrantTypes.ImplicitPassword]);

    expect(clientRepo.create).toHaveBeenCalledWith(
      'web',
      GrantTypes.ImplicitPassword,
    );
    expect(logger.log).toHaveBeenCalledWith(
      { clientId: 'client-id', grantType: GrantTypes.ImplicitPassword },
      GenerateClientCommand.name,
    );
    expect(JSON.stringify(logger.log.mock.calls)).not.toContain(
      'client-secret',
    );
    expect(write).toHaveBeenCalledWith(
      expect.stringContaining('Client secret: client-secret'),
    );
    write.mockRestore();
  });

  it('should say a PKCE client has no secret', async () => {
    const write = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    clientRepo.create.mockResolvedValue({
      id: 'client-id',
      secret: null,
      grant_type: GrantTypes.PKCE,
    });

    await command.run(['app', GrantTypes.PKCE]);

    expect(write).toHaveBeenCalledWith(
      expect.stringContaining('No secret: PKCE clients are public.'),
    );
    write.mockRestore();
  });

  it('should reject a grant type that is not one of the choices', async () => {
    await expect(command.run(['web', 'implicit'])).rejects.toThrow(
      'Invalid grantType "implicit", choices: password, pkce, authorization-code',
    );
    expect(clientRepo.create).not.toHaveBeenCalled();
  });
});
