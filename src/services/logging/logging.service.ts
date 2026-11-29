import { ConsoleLogger, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SystemConfig } from '../../environment/environment-types.interface';
import { ClsService } from 'nestjs-cls';

/** A stack trace as Nest passes it: a string whose second line starts with "at" */
const STACK_PATTERN = /\n\s+at /;

@Injectable()
export class LoggingService extends ConsoleLogger {
  constructor(
    private configService: ConfigService,
    protected clsService: ClsService,
  ) {
    // @nest12-rollback: super();
    // json (LOG_FORMAT): one object per line, with executionType/executionId as top-level fields
    super({
      json:
        configService.getOrThrow<SystemConfig>('system').logFormat === 'json',
      flattenParams: true,
    });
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

  public verbose(message: unknown, context: string) {
    super.verbose(
      this.generateMessage(message),
      ...this.executionParams(),
      context,
    );
  }

  // @nest12-rollback: public error(message: unknown, stackOrContext: string) {
  //   super.error(this.generateMessage(message), ...this.executionParams(), stackOrContext, 'ExceptionsHandler');
  // (every error was labelled ExceptionsHandler, and a caller's context was printed as a stack trace)
  /**
   * Error with the caller's context: error(message, context), error(message, stack, context) or
   * error(errorObject) (Nest's exception handler), whose stack Nest prints itself
   * @param message
   * @param stackOrContext
   * @param context
   */
  public error(message: unknown, stackOrContext?: string, context?: string) {
    const stack =
      context !== undefined || STACK_PATTERN.test(stackOrContext ?? '')
        ? stackOrContext
        : undefined;
    const errorContext = context ?? (stack ? undefined : stackOrContext);

    super.error(
      this.generateMessage(message),
      ...this.executionParams(),
      ...(stack ? [stack] : []),
      ...(errorContext ? [errorContext] : []),
    );
  }

  public fatal(message: unknown, context: string) {
    super.fatal(
      this.generateMessage(message),
      ...this.executionParams(),
      context,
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

  /**
   * The message as given: ConsoleLogger formats errors (stack, cause, extra fields) and objects itself,
   * and serialises them in json mode
   * @param message
   */
  public generateMessage(message: unknown): unknown {
    // @nest12-rollback: inside a CLS context, non-string messages were JSON.stringified with errors reduced
    // to name/message/stack — which flattened stacks into one line, dropped cause/sql/extra fields, and
    // threw on circular values or BigInt:
    // if (!this.clsService.isActive()) return message;
    // return typeof message === 'string' ? message : JSON.stringify(message, (key, value) =>
    //   value instanceof Error ? { name: value.name, message: value.message, stack: value.stack } : value);
    return message;
  }
}
