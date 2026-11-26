import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { join } from 'node:path';
import { GenerateOauthKeysCommand } from './generate-oauth-keys.command';

describe('GenerateOauthKeysCommand', () => {
  let command: GenerateOauthKeysCommand;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GenerateOauthKeysCommand,
        { provide: Logger, useValue: { debug: jest.fn(), error: jest.fn() } },
        {
          provide: ConfigService,
          useValue: { getOrThrow: () => ({ passphrase: 'passphrase' }) },
        },
      ],
    }).compile();

    command = module.get<GenerateOauthKeysCommand>(GenerateOauthKeysCommand);
  });

  it('should generate an RSA key pair and save both keys', async () => {
    const savePrivateKey = jest
      .spyOn(command, 'savePrivateKey')
      .mockResolvedValue(true);
    const savePublicKey = jest
      .spyOn(command, 'savePublicKey')
      .mockResolvedValue(true);

    await command.run();

    expect(savePrivateKey).toHaveBeenCalledWith(
      expect.stringContaining('-----BEGIN ENCRYPTED PRIVATE KEY-----'),
    );
    expect(savePublicKey).toHaveBeenCalledWith(
      expect.stringContaining('-----BEGIN PUBLIC KEY-----'),
    );
  });

  it('should reject when a key cannot be saved', async () => {
    jest.spyOn(command, 'savePrivateKey').mockResolvedValue(true);
    jest
      .spyOn(command, 'savePublicKey')
      .mockRejectedValue(new Error('EACCES: permission denied'));

    await expect(command.run()).rejects.toThrow('EACCES: permission denied');
  });

  it('should store keys in the storage directory', () => {
    expect(command.filePath('private-key.pem')).toEqual(
      join(process.cwd(), 'storage', 'private-key.pem'),
    );
  });
});
