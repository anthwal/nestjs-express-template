import type { Logger } from '@nestjs/common';
import type { LogFn } from 'umzug';

/**
 * Adapts the application logger to umzug's logger interface, so umzug's
 * messages are logged with the context of the command running the migrations.
 */
export class MigrationLogger implements Record<
  'info' | 'warn' | 'error' | 'debug',
  LogFn
> {
  constructor(
    private readonly logger: Logger,
    private readonly context: string,
  ) {}

  public info(message: Record<string, unknown>): void {
    this.logger.log(message, this.context);
  }

  public warn(message: Record<string, unknown>): void {
    this.logger.warn(message, this.context);
  }

  public error(message: Record<string, unknown>): void {
    this.logger.error(message, this.context);
  }

  public debug(message: Record<string, unknown>): void {
    this.logger.debug(message, this.context);
  }
}
