import { Test, TestingModule } from '@nestjs/testing';
import { HashEncryptService } from './hash-encrypt.service';
// @nest12-rollback: import { compare } from 'bcrypt';
import { verify } from 'argon2';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, randomBytes } from 'node:crypto';

describe('HashEncryptService', () => {
  let service: HashEncryptService;

  // @nest12-rollback: const configService: ConfigService = { get: (value) => value } as any;
  const configService = { getOrThrow: jest.fn(() => 'test-app-secret') };

  const createService = async (): Promise<HashEncryptService> => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HashEncryptService,
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    const instance = module.get<HashEncryptService>(HashEncryptService);
    await instance.onApplicationBootstrap();
    return instance;
  };

  beforeEach(async () => {
    configService.getOrThrow.mockReturnValue('test-app-secret');
    service = await createService();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should hash the value provided with argon2id', async () => {
    const sample = 'sample';
    const hashedValue = await service.createHash(sample);

    expect(hashedValue).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await verify(hashedValue, sample)).toEqual(true);
  });

  it('should salt every hash', async () => {
    expect(await service.createHash('sample')).not.toEqual(
      await service.createHash('sample'),
    );
  });

  it('should return true when hash comparison passes', async () => {
    const sample = 'sample';
    const hashedValue = await service.createHash(sample);

    expect(await service.checkHash(sample, hashedValue)).toEqual(true);
    expect(await service.checkHash('other', hashedValue)).toEqual(false);
  });

  it('should not match hashes that are not argon2, such as old bcrypt hashes', async () => {
    const bcryptHash =
      '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

    expect(await service.checkHash('sample', bcryptHash)).toEqual(false);
    expect(await service.checkHash('sample', '')).toEqual(false);
  });

  it('should encrypt and decrypt content', async () => {
    const text = '{"client_id":"abc","redirect_url":"http://localhost/cb"}';

    const encryptedText = await service.encrypt(text);

    expect(encryptedText).toMatch(/^v1\.[\w-]{16}\.[\w-]{22}\.[\w-]+$/);
    expect(encryptedText).not.toContain('client_id');
    expect(await service.decrypt(encryptedText)).toEqual(text);
    expect(configService.getOrThrow).toHaveBeenCalledWith('APP_SECRET');
  });

  it('should use a random IV, so equal values encrypt differently', async () => {
    expect(await service.encrypt('sample')).not.toEqual(
      await service.encrypt('sample'),
    );
  });

  it('should reject values that were altered', async () => {
    const [format, iv, tag, ciphertext] = (
      await service.encrypt('{"redirect_url":"http://localhost/cb"}')
    ).split('.');
    const bytes = Buffer.from(ciphertext, 'base64url');
    bytes[5] ^= 0x01;
    const altered = [format, iv, tag, bytes.toString('base64url')].join('.');

    await expect(service.decrypt(altered)).rejects.toThrow(
      'Unsupported state or unable to authenticate data',
    );
  });

  it('should authenticate the version: a ciphertext made without it is rejected', async () => {
    // Same key and format, but the version label was not bound as AAD
    const key = (service as unknown as { key: Buffer }).key;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([
      cipher.update('sample', 'utf8'),
      cipher.final(),
    ]);
    const unbound = [
      'v1',
      iv.toString('base64url'),
      cipher.getAuthTag().toString('base64url'),
      ciphertext.toString('base64url'),
    ].join('.');

    await expect(service.decrypt(unbound)).rejects.toThrow(
      'Unsupported state or unable to authenticate data',
    );
  });

  it('should reject values encrypted with another APP_SECRET', async () => {
    const encryptedText = await service.encrypt('sample');
    configService.getOrThrow.mockReturnValue('another-app-secret');
    const otherService = await createService();

    await expect(otherService.decrypt(encryptedText)).rejects.toThrow(
      'Unsupported state or unable to authenticate data',
    );
  });

  it.each([
    ['the old hex format', 'a1b2c3d4e5f6'],
    ['an unknown version', 'v2.aaaa.bbbb.cccc'],
    ['extra parts', 'v1.aaaa.bbbb.cccc.dddd'],
    ['an empty value', ''],
  ])('should reject %s', async (_, value) => {
    await expect(service.decrypt(value)).rejects.toThrow(
      'Invalid encrypted value',
    );
  });
});
