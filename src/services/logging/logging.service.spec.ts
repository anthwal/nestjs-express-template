import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { CLS_ID, ClsService, ClsServiceManager } from 'nestjs-cls';
import { LoggingService } from './logging.service';
import { context, trace, TraceFlags } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';

describe('LoggingService', () => {
  let service: LoggingService;
  let cls: ClsService;
  const configService = { getOrThrow: jest.fn(() => ({ debug: true })) };

  beforeEach(async () => {
    cls = ClsServiceManager.getClsService();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoggingService,
        { provide: ConfigService, useValue: configService },
        { provide: ClsService, useValue: cls },
      ],
    }).compile();

    service = module.get<LoggingService>(LoggingService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('should log the execution type and id as structured params, not as a message prefix', () => {
    const log = jest.spyOn(ConsoleLogger.prototype, 'log').mockImplementation();

    cls.run(() => {
      cls.set(CLS_ID, '0193b6f0-0000-7000-8000-000000000001');
      cls.set('type', 'REQUEST');
      service.log('Validating payload', 'AccessTokenService');
    });

    expect(log).toHaveBeenCalledWith(
      'Validating payload',
      {
        executionType: 'REQUEST',
        executionId: '0193b6f0-0000-7000-8000-000000000001',
      },
      'AccessTokenService',
    );
  });

  it.each([
    [
      'message and context',
      ['Migration failed', 'RunMigrationCommand'],
      ['Migration failed', 'RunMigrationCommand'],
    ],
    [
      'message and stack',
      ['Failed', 'Error: Failed\n    at x (file.ts:1:1)'],
      ['Failed', 'Error: Failed\n    at x (file.ts:1:1)'],
    ],
    [
      'message, stack and context',
      ['Failed', 'Error: Failed\n    at x (file.ts:1:1)', 'Worker'],
      ['Failed', 'Error: Failed\n    at x (file.ts:1:1)', 'Worker'],
    ],
  ])(
    'should keep the caller context of errors logged with %s, params after the message',
    (_, args, expected) => {
      const error = jest
        .spyOn(ConsoleLogger.prototype, 'error')
        .mockImplementation();

      cls.run(() => {
        cls.set(CLS_ID, '0193b6f0-0000-7000-8000-000000000001');
        cls.set('type', 'COMMAND');
        service.error(...(args as [string, string?, string?]));
      });

      const [message, ...rest] = expected;
      expect(error).toHaveBeenCalledWith(
        message,
        {
          executionType: 'COMMAND',
          executionId: '0193b6f0-0000-7000-8000-000000000001',
        },
        ...rest,
      );
    },
  );

  it('should hand error objects to ConsoleLogger as they are (Nest prints stack, cause and fields)', () => {
    const error = jest
      .spyOn(ConsoleLogger.prototype, 'error')
      .mockImplementation();
    const exception = new Error('Login failed', {
      cause: new Error('No user'),
    });

    service.error(exception);

    expect(error).toHaveBeenCalledWith(exception);
  });

  it('should hand objects to ConsoleLogger as they are, also circular ones', () => {
    const log = jest.spyOn(ConsoleLogger.prototype, 'log').mockImplementation();
    const circular: Record<string, unknown> = { id: 1 };
    circular.self = circular;

    cls.run(() => {
      cls.set(CLS_ID, '0193b6f0-0000-7000-8000-000000000001');
      cls.set('type', 'REQUEST');
      service.log(circular, 'Probe');
    });

    expect(log).toHaveBeenCalledWith(
      circular,
      expect.objectContaining({ executionType: 'REQUEST' }),
      'Probe',
    );
  });

  it.each([
    ['json', true],
    ['pretty', false],
  ])('should print %s logs for LOG_FORMAT=%s', (logFormat, json) => {
    const logger = new LoggingService(
      {
        getOrThrow: () => ({ debug: true, logFormat }),
      } as unknown as ConfigService,
      cls,
    );

    expect(
      (logger as unknown as { options: { json?: boolean } }).options,
    ).toEqual(expect.objectContaining({ json, flattenParams: true }));
  });

  it('should log without params outside a CLS context', () => {
    const warn = jest
      .spyOn(ConsoleLogger.prototype, 'warn')
      .mockImplementation();

    service.warn('Starting', 'Bootstrap');

    expect(warn).toHaveBeenCalledWith('Starting', 'Bootstrap');
  });

  it('should log debug messages only when debug is enabled', () => {
    const debug = jest
      .spyOn(ConsoleLogger.prototype, 'debug')
      .mockImplementation();

    configService.getOrThrow.mockReturnValueOnce({ debug: false });
    service.debug('Hidden', 'Probe');
    service.debug('Shown', 'Probe');

    expect(debug).toHaveBeenCalledTimes(1);
    expect(debug).toHaveBeenCalledWith('Shown', 'Probe');
  });

  it('should add structured fields given before the context', () => {
    const warn = jest
      .spyOn(ConsoleLogger.prototype, 'warn')
      .mockImplementation();

    service.warn('Rejected', { rejectedRequestIdLength: 37 }, 'Probe');

    expect(warn).toHaveBeenCalledWith(
      'Rejected',
      { rejectedRequestIdLength: 37 },
      'Probe',
    );
  });

  it("should add the request's trace to its lines", () => {
    const log = jest.spyOn(ConsoleLogger.prototype, 'log').mockImplementation();

    cls.run(() => {
      cls.set(CLS_ID, '0193b6f0-0000-7000-8000-000000000001');
      cls.set('type', 'REQUEST');
      cls.set('traceId', '4bf92f3577b34da6a3ce929d0e0e4736');
      cls.set('parentSpanId', '00f067aa0ba902b7');
      service.log('Handled', 'Probe');
    });

    expect(log).toHaveBeenCalledWith(
      'Handled',
      {
        executionType: 'REQUEST',
        executionId: '0193b6f0-0000-7000-8000-000000000001',
        traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
        parentSpanId: '00f067aa0ba902b7',
      },
      'Probe',
    );
  });

  it('should prefer the active OpenTelemetry span to the incoming traceparent', () => {
    const log = jest.spyOn(ConsoleLogger.prototype, 'log').mockImplementation();
    const contextManager = new AsyncLocalStorageContextManager().enable();
    context.setGlobalContextManager(contextManager);

    try {
      cls.run(() => {
        cls.set(CLS_ID, '0193b6f0-0000-7000-8000-000000000001');
        cls.set('type', 'REQUEST');
        cls.set('traceId', '4bf92f3577b34da6a3ce929d0e0e4736');
        cls.set('parentSpanId', '00f067aa0ba902b7');
        context.with(
          trace.setSpanContext(context.active(), {
            traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
            spanId: 'd2a46db2158de1c9',
            traceFlags: TraceFlags.SAMPLED,
          }),
          () => service.log('Handled', 'Probe'),
        );
      });
    } finally {
      context.disable();
    }

    expect(log).toHaveBeenCalledWith(
      'Handled',
      {
        executionType: 'REQUEST',
        executionId: '0193b6f0-0000-7000-8000-000000000001',
        traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
        spanId: 'd2a46db2158de1c9',
      },
      'Probe',
    );
  });
});
