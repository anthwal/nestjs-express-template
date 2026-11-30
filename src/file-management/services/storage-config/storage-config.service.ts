import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LocalDisk,
  S3Disk,
  StorageDisk,
  StorageModuleOptions,
  StorageOptionsFactory,
} from '@nestjs/storage';
import {
  FilesystemConfig,
  FilesystemNames,
} from '../../../environment/environment-types.interface';

/**
 * Builds the @nestjs/storage disks from the `filesystem` config
 */
@Injectable()
export class StorageConfigService implements StorageOptionsFactory {
  constructor(private readonly configService: ConfigService) {}

  public createStorageOptions(): StorageModuleOptions {
    const config =
      this.configService.getOrThrow<FilesystemConfig>('filesystem');
    const disks = this.disks(config);

    for (const [setting, disk] of [
      ['FILESYSTEM_DISK', config.default],
      ['FILESYSTEM_UPLOAD_DISK', config.uploadDisk],
    ] as const) {
      if (!disks[disk]) {
        throw new Error(
          `${setting} is "${disk}", which is not a configured disk (configured: ${Object.keys(disks).join(', ')})`,
        );
      }
    }

    return { default: config.default, disks };
  }

  /**
   * The configured disks: local always, s3 when its bucket is set.
   * Adding a disk: see FilesystemConfig in environment-types.interface.ts.
   * @param config
   */
  protected disks(
    config: FilesystemConfig,
  ): Partial<Record<FilesystemNames, StorageDisk>> {
    return {
      local: new LocalDisk(config.local),
      ...(config.s3 ? { s3: new S3Disk(config.s3) } : {}),
    };
  }
}
