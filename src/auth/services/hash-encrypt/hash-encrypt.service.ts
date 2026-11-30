import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
// @nest12-rollback: import { hash, compare } from 'bcrypt';
import { argon2id, hash, HashOptions, verify } from 'argon2';
// @nest12-rollback: import { createCipheriv, scrypt, createDecipheriv } from 'node:crypto';
import {
  createCipheriv,
  createDecipheriv,
  hkdf,
  randomBytes,
} from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { promisify } from 'node:util';
import { Buffer } from 'node:buffer';

/**
 * Version tag of the encrypted format, so the format can change later without breaking old values
 */
const ENCRYPTION_FORMAT = 'v1';

@Injectable()
export class HashEncryptService implements OnApplicationBootstrap {
  // @nest12-rollback: protected saltRounds = 10;

  /**
   * Argon2id cost, the OWASP Password Storage Cheat Sheet minimum (19 MiB memory, 2 passes, 1 lane).
   * Memory is the strongest knob; each hash in flight holds memoryCost KiB, so raise it only as far as
   * concurrent logins x memoryCost fits the process memory limit (APP_MAX_RSS_MEMORY).
   * The parameters are stored in every hash: changing them affects new hashes only.
   */
  protected hashOptions: HashOptions = {
    type: argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  };

  // @nest12-rollback: private ivBuffer: Buffer; (a fixed IV: every value was encrypted with the same one)

  private key: Buffer;

  constructor(private configService: ConfigService) {}

  public async onApplicationBootstrap(): Promise<void> {
    await this.configureConfig();
  }

  // @nest12-rollback: bcrypt comparison
  // public async checkHash(value: string, hash: string): Promise<boolean> {
  //   return compare(value, hash);
  // }

  /**
   * Compares value and hash and returns true if match.
   * Hashes that are not argon2 (e.g. bcrypt hashes from before) never match.
   * @param value
   * @param hashedValue
   */
  public async checkHash(value: string, hashedValue: string): Promise<boolean> {
    if (!hashedValue?.startsWith('$argon2')) {
      return false;
    }

    return verify(hashedValue, value);
  }

  // @nest12-rollback: bcrypt hashing
  // public async createHash(value: string): Promise<string> {
  //   return hash(value, this.saltRounds);
  // }

  /**
   * Returns the argon2id hash of a value (with a random salt, encoded in the result)
   * @param value
   */
  public async createHash(value: string): Promise<string> {
    return hash(value, this.hashOptions);
  }

  // @nest12-rollback: AES-256-CTR with a fixed IV and no integrity check (an encrypted value could be
  // altered without detection, and equal values encrypted to equal output)
  // public async encrypt(token: string): Promise<string> {
  //   const cipher = createCipheriv('aes-256-ctr', this.key, this.ivBuffer);
  //   let encryptedData = cipher.update(token, 'utf8', 'hex');
  //   encryptedData += cipher.final('hex');
  //   return encryptedData;
  // }

  /**
   * Encrypts content with AES-256-GCM and a random IV.
   * Result: "v1.<iv>.<auth tag>.<ciphertext>", each part base64url (safe in URLs, forms and cookies).
   * The version is authenticated too (AAD), so a ciphertext only decrypts under the version it was made for.
   * @param token
   */
  public async encrypt(token: string): Promise<string> {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(ENCRYPTION_FORMAT, 'utf8'));
    const ciphertext = Buffer.concat([
      cipher.update(token, 'utf8'),
      cipher.final(),
    ]);

    return [ENCRYPTION_FORMAT, iv, cipher.getAuthTag(), ciphertext]
      .map((part) =>
        typeof part === 'string' ? part : part.toString('base64url'),
      )
      .join('.');
  }

  // @nest12-rollback: AES-256-CTR decryption
  // public async decrypt(token: string): Promise<string> {
  //   const decipher = createDecipheriv('aes-256-ctr', this.key, this.ivBuffer);
  //   let decryptData = decipher.update(token, 'hex', 'utf8');
  //   decryptData += decipher.final('utf8');
  //   return decryptData;
  // }

  /**
   * Decrypts a value from encrypt(). Rejects when the value is malformed, was altered, or was encrypted
   * with another key.
   * @param token
   */
  public async decrypt(token: string): Promise<string> {
    const [format, iv, authTag, ciphertext, ...rest] = String(token).split('.');
    if (
      format !== ENCRYPTION_FORMAT ||
      ciphertext === undefined ||
      rest.length
    ) {
      throw new Error('Invalid encrypted value');
    }

    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.key,
      Buffer.from(iv, 'base64url'),
      { authTagLength: 16 },
    );
    decipher.setAAD(Buffer.from(format, 'utf8'));
    decipher.setAuthTag(Buffer.from(authTag, 'base64url'));

    return Buffer.concat([
      decipher.update(Buffer.from(ciphertext, 'base64url')),
      // throws when the authentication tag does not match
      decipher.final(),
    ]).toString('utf8');
  }

  // @nest12-rollback: scrypt with a constant salt, and a fixed IV from APP_ENCRYPT_HEX_KEY
  // public async configureConfig(): Promise<void> {
  //   const secret = this.configService.getOrThrow<string>('APP_SECRET');
  //   this.ivBuffer = Buffer.from(
  //     this.configService.get<string>('APP_ENCRYPT_HEX_KEY', '1bce5155bf46c13c'),
  //   );
  //   this.key = (await promisify(scrypt)(secret, 'salt', 32)) as Buffer;
  // }

  /**
   * Derives the encryption key from APP_SECRET with HKDF-SHA256. The "info" label keeps this key separate
   * from other uses of APP_SECRET (e.g. the session cookie signature). APP_ENCRYPT_HEX_KEY is no longer used.
   */
  public async configureConfig(): Promise<void> {
    const secret = this.configService.getOrThrow<string>('APP_SECRET');
    this.key = Buffer.from(
      await promisify(hkdf)(
        'sha256',
        secret,
        Buffer.alloc(0),
        'HashEncryptService:aes-256-gcm:v1',
        32,
      ),
    );
  }
}
