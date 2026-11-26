import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { LocalDisk, S3Disk } from '@nestjs/storage';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StorageConfigService } from './storage-config.service';
import { FilesystemConfig } from '../../../environment/environment-types.interface';

describe('StorageConfigService', () => {
  let service: StorageConfigService;
  let root: string;
  const configService = { getOrThrow: jest.fn() };
  const filesystem = (
    overrides: Partial<FilesystemConfig> = {},
  ): FilesystemConfig => ({
    default: 'local',
    uploadDisk: 'local',
    maxUploadSize: 1024,
    local: { root },
    ...overrides,
  });
  const s3 = { bucket: 'uploads', region: 'eu-central-1' };

  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'disk-'));
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageConfigService,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<StorageConfigService>(StorageConfigService);
  });

  afterEach(() => rmSync(root, { recursive: true }));

  it('should register only the local disk without an S3 bucket', () => {
    configService.getOrThrow.mockReturnValue(filesystem());

    const options = service.createStorageOptions();

    expect(options.default).toEqual('local');
    expect(Object.keys(options.disks ?? {})).toEqual(['local']);
    expect(options.disks?.local).toBeInstanceOf(LocalDisk);
    expect(configService.getOrThrow).toHaveBeenCalledWith('filesystem');
  });

  it('should register the s3 disk next to the local one, e.g. for uploads only', () => {
    // S3Disk reads the standard AWS credential variables when it is created
    process.env.AWS_ACCESS_KEY_ID = 'test-key';
    process.env.AWS_SECRET_ACCESS_KEY = 'test-secret';
    configService.getOrThrow.mockReturnValue(
      filesystem({ s3, uploadDisk: 's3' }),
    );

    try {
      const options = service.createStorageOptions();

      expect(options.default).toEqual('local');
      expect(options.disks?.local).toBeInstanceOf(LocalDisk);
      expect(options.disks?.s3).toBeInstanceOf(S3Disk);
    } finally {
      delete process.env.AWS_ACCESS_KEY_ID;
      delete process.env.AWS_SECRET_ACCESS_KEY;
    }
  });

  it('should fail at startup when the s3 disk has no credentials', () => {
    configService.getOrThrow.mockReturnValue(filesystem({ s3 }));

    expect(() => service.createStorageOptions()).toThrow(
      'S3Disk needs credentials',
    );
  });

  it.each([
    ['FILESYSTEM_DISK', { default: 's3' as const }],
    ['FILESYSTEM_UPLOAD_DISK', { uploadDisk: 's3' as const }],
  ])(
    'should fail when %s names a disk that is not configured',
    (setting, overrides) => {
      configService.getOrThrow.mockReturnValue(filesystem(overrides));

      expect(() => service.createStorageOptions()).toThrow(
        `${setting} is "s3", which is not a configured disk (configured: local)`,
      );
    },
  );
});
