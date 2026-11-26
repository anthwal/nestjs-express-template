import { join } from 'node:path';
import {
  FilesystemConfig,
  FilesystemNames,
} from '../environment-types.interface';

// @nest12-rollback: placeholder settings for the former (never implemented) filesystem layer.
// export const filesystemConfig = () => ({
//   filesystem: {
//     defaultDriver: 'local',
//   } as FilesystemConfig,
// });

/**
 * Default largest upload: 10 MiB. Multer has no limit unless one is set.
 */
const DEFAULT_MAX_UPLOAD_SIZE = 10 * 1024 * 1024;

// Adding a disk (another bucket, R2, …): see FilesystemConfig in environment-types.interface.ts.
export const filesystemConfig = () => {
  const defaultDisk = (process.env.FILESYSTEM_DISK ||
    'local') as FilesystemNames;

  return {
    filesystem: {
      default: defaultDisk,
      uploadDisk: (process.env.FILESYSTEM_UPLOAD_DISK ||
        defaultDisk) as FilesystemNames,
      maxUploadSize: Number(
        process.env.FILESYSTEM_MAX_UPLOAD_SIZE || DEFAULT_MAX_UPLOAD_SIZE,
      ),
      local: {
        // storage/uploads is git-ignored; created at startup when missing.
        root: join(process.cwd(), 'storage', 'uploads'),
      },
      // Credentials come from AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY (/ AWS_SESSION_TOKEN).
      s3: process.env.FILESYSTEM_S3_BUCKET
        ? {
            bucket: process.env.FILESYSTEM_S3_BUCKET,
            region: process.env.FILESYSTEM_S3_REGION || undefined,
            endpoint: process.env.FILESYSTEM_S3_ENDPOINT || undefined,
            forcePathStyle:
              process.env.FILESYSTEM_S3_FORCE_PATH_STYLE === 'true',
            publicUrl: process.env.FILESYSTEM_S3_PUBLIC_URL || undefined,
          }
        : undefined,
    } as FilesystemConfig,
  };
};
