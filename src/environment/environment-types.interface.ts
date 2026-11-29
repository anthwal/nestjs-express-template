import { SequelizeModuleOptions } from '@nestjs/sequelize';
import { ConnectionNames } from '../databases/connection-names';
// @nest12-rollback: import { MailerOptions } from '@nestjs-modules/mailer';
import type { MailAddress, SmtpTransportOptions } from '@nestjs/mail';
import type { LocalDiskOptions, S3DiskOptions } from '@nestjs/storage';
import { SessionOptions } from 'express-session';

export interface SystemConfig {
  port: number;
  url: string;
  secret: string;
  maxHeapMemory: number;
  maxRssMemory: number;
  debug: boolean;
  checkMemory: boolean;
  /** LOG_FORMAT; default json when NODE_ENV=production, pretty otherwise */
  logFormat: 'json' | 'pretty';
}

export interface ClusterConfig {
  enable: boolean;
  cpuMax: number;
  maxWorkerAttempts: number;
  healthCheckConfig: {
    primaryCheckInterval: number;
    auditInterval: number;
    thresholdPercentage: number;
    totalAttempts: number;
  };
}

export interface DatabaseConnectionConfig extends SequelizeModuleOptions {
  migrationDirectory: string;
  seedingDirectory: string;
}

export interface DatabaseConfig {
  databases: Record<ConnectionNames, DatabaseConnectionConfig>;
}

// @nest12-rollback: mail moved from @nestjs-modules/mailer to @nestjs/mail.
// export interface MailConfig extends MailerOptions {
//   driver: 'log' | 'smtp';
// }
/**
 * Mail settings, built from env in configs/mail.ts and turned into a transport by
 * MailConfigService (src/mail/services/mail-config).
 *
 * Adding a third-party mail service:
 * 1. Add a driver here ('sendgrid', …) with a key for its options (e.g. `sendgrid?: SendGridTransportOptions`).
 * 2. Read its env vars in configs/mail.ts; declare them in src/node.d.ts and .env.example.
 * 3. Add a case to MailConfigService.createMailOptions() that returns its transport.
 *
 * Transports available in @nestjs/mail, with their options types:
 * - SendGridTransport (SendGridTransportOptions: apiKey)
 * - ResendTransport (ResendTransportOptions: apiKey)
 * - PostmarkTransport (PostmarkTransportOptions: serverToken)
 * - SesTransport (SesTransportOptions: region, credentials) for Amazon SES
 * Services without a built-in transport, e.g. Mailchimp Transactional (Mandrill):
 * - through their SMTP relay with the existing 'smtp' driver (Mandrill: smtp.mandrillapp.com,
 *   port 587, an API key as the password), or
 * - with a class extending MailTransport from @nestjs/mail, implementing
 *   `send(message, options): Promise<MailTransportResult>` against the service's API.
 * See https://docs.nestjs.com/application/mail for the transport details.
 */
export interface MailConfig {
  driver: 'log' | 'smtp';
  from: MailAddress;
  smtp: SmtpTransportOptions;
}

export interface SessionConfig extends Partial<SessionOptions> {
  driver: 'memory' | 'file';
  /** Cookie name (SESSION_NAME, default nestjs-session); the OAuth login session adds `-oauth` */
  name: string;
  secureCookie: boolean;
}

export interface JwtConfig {
  expirationTimeAccessToken: number | null;
  expirationTimeRefreshToken: number | null;
  passphrase: string;
}

export interface ViewConfig {
  viewPath: string;
  publicPath: string;
  templateCaching: boolean;
}

// @nest12-rollback: placeholder settings for the former (never implemented) filesystem layer.
// export type FilesystemNames = 'local';
// export interface FilesystemConfig {
//   defaultDriver: FilesystemNames;
// }

/**
 * Names of the storage disks the application can register
 */
export type FilesystemNames = 'local' | 's3';

/**
 * Storage settings, built from env in configs/filesystemConfig.ts and turned into
 * @nestjs/storage disks by StorageConfigService (src/file-management/services/storage-config).
 * Use a disk with `storage.disk(name)` / `@InjectDisk(name)`, uploads go to `uploadDisk`
 * through the global Multer configuration (MulterConfigService).
 *
 * Adding a disk:
 * 1. Add its name to FilesystemNames and an options key here (e.g. `archive?: S3DiskOptions`).
 * 2. Read its env vars in configs/filesystemConfig.ts; declare them in src/node.d.ts and .env.example.
 * 3. Register it in StorageConfigService.disks().
 *
 * Disks available in @nestjs/storage: LocalDisk (LocalDiskOptions), S3Disk (S3DiskOptions) for
 * AWS S3 and S3-compatible stores (Cloudflare R2, MinIO, Backblaze B2, Google Cloud Storage
 * through its S3 interoperability endpoint) and InMemoryDisk for tests. Anything else: a class
 * extending StorageDisk from @nestjs/storage. See https://docs.nestjs.com/application/file-storage.
 */
export interface FilesystemConfig {
  /** Disk used when none is named */
  default: FilesystemNames;
  /** Disk that file uploads (FileInterceptor & co.) are stored on */
  uploadDisk: FilesystemNames;
  /** Largest accepted upload, in bytes */
  maxUploadSize: number;
  local: LocalDiskOptions;
  /** Only set when FILESYSTEM_S3_BUCKET is configured */
  s3?: S3DiskOptions;
}

export interface CorsConfig {
  origins: string[];
}

export interface OauthConfig {
  /** Private-use uri schemes of native apps allowed as OAuth redirects, e.g. com.example.app */
  redirectSchemes: string[];
  /** Milliseconds an authorization code can be exchanged after it is issued */
  authorizationCodeLifetime: number;
}
