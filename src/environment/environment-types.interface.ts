import { SequelizeModuleOptions } from '@nestjs/sequelize';
import { ConnectionNames } from '../databases/connection-names';
// @nest12-rollback: import { MailerOptions } from '@nestjs-modules/mailer';
import type { MailAddress, SmtpTransportOptions } from '@nestjs/mail';
import { SessionOptions } from 'express-session';

export interface SystemConfig {
  port: number;
  url: string;
  secret: string;
  maxHeapMemory: number;
  maxRssMemory: number;
  debug: boolean;
  checkMemory: boolean;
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

export type FilesystemNames = 'local';
export interface FilesystemConfig {
  defaultDriver: FilesystemNames;
}

export interface CorsConfig {
  origins: string[];
}
