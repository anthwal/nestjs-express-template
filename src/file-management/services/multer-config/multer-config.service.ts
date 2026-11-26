import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  MulterModuleOptions,
  MulterOptionsFactory,
} from '@nestjs/platform-node';
import { uploadToDisk } from '@nestjs/storage';
import { FilesystemConfig } from '../../../environment/environment-types.interface';

/**
 * Default options of every FileInterceptor/FilesInterceptor/…: uploads are streamed straight
 * onto the configured upload disk (no memory buffering, no temp files) and are removed again
 * when the request fails. Routes can still pass their own options, e.g.
 * `FileInterceptor('file', { storage: uploadToDisk({ disk: 's3', contentTypes: ['image/png'] }) })`.
 */
@Injectable()
export class MulterConfigService implements MulterOptionsFactory {
  constructor(private readonly configService: ConfigService) {}

  public createMulterOptions(): MulterModuleOptions {
    const config =
      this.configService.getOrThrow<FilesystemConfig>('filesystem');

    return {
      storage: uploadToDisk({ disk: config.uploadDisk }),
      limits: { fileSize: config.maxUploadSize },
    };
  }
}
