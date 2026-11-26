import { Injectable, Logger } from '@nestjs/common';
import { Command, CommandRunner } from 'nest-commander';
import { generateKeyPair } from 'node:crypto';
import { promises as fsPromises } from 'node:fs';
import { join } from 'node:path';
import { Buffer } from 'node:buffer';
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
    this.log.debug('Starting generation of keys');
    await new Promise((resolve, reject) => {
      generateKeyPair(
        'rsa',
        {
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
        },
        async (err, publicKey, privateKey) => {
          if (err) {
            this.log.error(err, 'CliCommandModule');
            reject(err);
            return;
          }
          this.log.debug('Keys generated.', 'CliCommandModule');
          await Promise.all([
            this.savePrivateKey(privateKey),
            this.savePublicKey(publicKey),
          ]);

          resolve(true);
        },
      );
    });
  }

  /**
   * Saves file to disk
   * @param privateKey
   */
  public async savePrivateKey(privateKey: string): Promise<boolean> {
    this.log.debug('Private key generated', 'CliCommandModule');
    this.log.debug(privateKey, 'CliCommandModule');
    this.log.debug('Starting to write private key in file', 'CliCommandModule');
    const filePath = this.filePath('private-key.pem');
    await fsPromises.writeFile(filePath, Buffer.from(privateKey));
    this.log.debug(`Private key saved to file ${filePath}`, 'CliCommandModule');
    return true;
  }

  /**
   * Saves file to disk
   * @param publicKey
   */
  public async savePublicKey(publicKey: string): Promise<boolean> {
    this.log.debug('Public key generated', 'CliCommandModule');
    this.log.debug(publicKey, 'CliCommandModule');
    this.log.debug('Starting to write public key in file', 'CliCommandModule');
    const filePath = this.filePath('public-key.pem');
    await fsPromises.writeFile(filePath, Buffer.from(publicKey));
    this.log.debug(`Public key saved to file ${filePath}`, 'CliCommandModule');
    return true;
  }

  public filePath(fileName: string): string {
    return join(process.cwd(), 'storage', fileName);
  }
}
