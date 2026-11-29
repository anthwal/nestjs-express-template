import { Injectable, Logger } from '@nestjs/common';
import { Command, CommandRunner } from 'nest-commander';
import { generateKeyPair } from 'node:crypto';
import { promises as fsPromises } from 'node:fs';
import { join } from 'node:path';
import { Buffer } from 'node:buffer';
import { promisify } from 'node:util';
import { ConfigService } from '@nestjs/config';
import { JwtConfig } from '../../../../environment/environment-types.interface';

@Injectable()
@Command({
  name: 'oauth:generate-keys',
  description: 'Generates private and public keys for jwt',
})
export class GenerateOauthKeysCommand extends CommandRunner {
  constructor(
    public log: Logger,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  public async run(): Promise<void> {
    const passphraseConfig = this.configService.getOrThrow<JwtConfig>('jwt');
    this.log.debug(
      'Starting generation of keys',
      GenerateOauthKeysCommand.name,
    );
    // Promisified so a failure while saving the keys rejects run() (CLI error handler, exit
    // code 1) instead of escaping from the async callback as an unhandled rejection.
    let keys: { publicKey: string; privateKey: string };
    try {
      keys = await promisify(generateKeyPair)('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: {
          type: 'spki',
          format: 'pem',
        },
        privateKeyEncoding: {
          type: 'pkcs8',
          format: 'pem',
          cipher: 'aes-256-cbc',
          passphrase: passphraseConfig.passphrase,
        },
      });
    } catch (error) {
      this.log.error(error, GenerateOauthKeysCommand.name);
      throw error;
    }
    this.log.debug('Keys generated.', GenerateOauthKeysCommand.name);
    await Promise.all([
      this.savePrivateKey(keys.privateKey),
      this.savePublicKey(keys.publicKey),
    ]);
  }

  /**
   * Saves file to disk
   * @param privateKey
   */
  public async savePrivateKey(privateKey: string): Promise<boolean> {
    this.log.debug('Private key generated', GenerateOauthKeysCommand.name);
    // @nest12-rollback: this.log.debug(privateKey, GenerateOauthKeysCommand.name); (keys do not belong in logs)
    this.log.debug(
      'Starting to write private key in file',
      GenerateOauthKeysCommand.name,
    );
    const filePath = this.filePath('private-key.pem');
    await fsPromises.writeFile(filePath, Buffer.from(privateKey));
    this.log.debug(
      `Private key saved to file ${filePath}`,
      GenerateOauthKeysCommand.name,
    );
    return true;
  }

  /**
   * Saves file to disk
   * @param publicKey
   */
  public async savePublicKey(publicKey: string): Promise<boolean> {
    this.log.debug('Public key generated', GenerateOauthKeysCommand.name);
    // @nest12-rollback: this.log.debug(publicKey, GenerateOauthKeysCommand.name); (keys do not belong in logs)
    this.log.debug(
      'Starting to write public key in file',
      GenerateOauthKeysCommand.name,
    );
    const filePath = this.filePath('public-key.pem');
    await fsPromises.writeFile(filePath, Buffer.from(publicKey));
    this.log.debug(
      `Public key saved to file ${filePath}`,
      GenerateOauthKeysCommand.name,
    );
    return true;
  }

  public filePath(fileName: string): string {
    return join(process.cwd(), 'storage', fileName);
  }
}
