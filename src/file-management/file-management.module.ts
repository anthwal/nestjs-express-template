// @nest12-rollback: nestjs-form-data (temp files in storage/uploads/tmp, deleted after the request)
// replaced by @nestjs/storage disks with uploads streamed to the upload disk by Multer.
// import { Module } from '@nestjs/common';
// import { FileSystemStoredFile, NestjsFormDataModule } from 'nestjs-form-data';
// import { join } from 'path';
//
// @Module({
//   imports: [
//     NestjsFormDataModule.config({
//       storage: FileSystemStoredFile,
//       cleanupAfterFailedHandle: true,
//       cleanupAfterSuccessHandle: true,
//       fileSystemStoragePath: join(process.cwd(), 'storage', 'uploads', 'tmp'),
//       isGlobal: true,
//     }),
//   ],
//   providers: [],
// })
// export class FileManagementModule {}
import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-node';
import { StorageModule } from '@nestjs/storage';
import { StorageConfigService } from './services/storage-config/storage-config.service';
import { MulterConfigService } from './services/multer-config/multer-config.service';

/**
 * Storage disks (inject `Storage`, `StorageDisk` or `@InjectDisk(name)` anywhere) and the
 * upload defaults of FileInterceptor & co. for every module.
 */
@Global()
@Module({
  imports: [
    StorageModule.forRootAsync({
      imports: [ConfigModule],
      useClass: StorageConfigService,
      isGlobal: true,
    }),
    MulterModule.registerAsync({
      imports: [ConfigModule],
      useClass: MulterConfigService,
    }),
  ],
  exports: [MulterModule],
})
export class FileManagementModule {}
