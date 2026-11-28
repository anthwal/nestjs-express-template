import { ConsoleLogger, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SystemConfig } from '../../environment/environment-types.interface';
import { ClsService } from 'nestjs-cls';

@Injectable()
export class LoggingService extends ConsoleLogger {
  constructor(
    private configService: ConfigService,
    protected clsService: ClsService,
  ) {
    super();
  }

  // @nest12-rollback: every method passed only (generateMessage(message), context), e.g.
  // super.log(this.generateMessage(message), context);
  public debug(message: unknown, context: string) {
    if (this.configService.getOrThrow<SystemConfig>('system').debug) {
      super.debug(
        this.generateMessage(message),
        ...this.executionParams(),
        context,
      );
    }
  }

  public info(message: unknown, context: string): void {
    return this.log(message, context);
  }

  public log(message: unknown, context: string) {
    super.log(
      this.generateMessage(message),
      ...this.executionParams(),
      context,
    );
  }

  public error(message: unknown, stackOrContext: string) {
    super.error(
      this.generateMessage(message),
      ...this.executionParams(),
      stackOrContext,
      'ExceptionsHandler',
    );
  }

  public warn(message: unknown, context: string) {
    super.warn(
      this.generateMessage(message),
      ...this.executionParams(),
      context,
    );
  }

  /**
   * The current execution (request, command, …) as structured params, so the type and id are separate,
   * indexable fields instead of a `[TYPE-id]` message prefix. Nothing outside a CLS context.
   */
  protected executionParams():
    [{ executionType: string; executionId: string }] | [] {
    if (!this.clsService.isActive()) {
      return [];
    }

    return [
      {
        executionType: this.clsService.get<string>('type') || 'Default',
        executionId: this.clsService.getId(),
      },
    ];
  }

  public generateMessage(message: unknown): unknown {
    if (!this.clsService.isActive()) {
      return message;
    }

    // @nest12-rollback: return `[${
    //   this.clsService.get('type') || 'Default'
    // }-${this.clsService.getId()}] ${
    return typeof message === 'string'
      ? message
      : JSON.stringify(message, (key, value) => {
          if (value instanceof Error) {
            return {
              name: value.name,
              message: value.message,
              stack: value.stack,
            };
          }
          return value;
        });
    // @nest12-rollback: }`;
  }
}
