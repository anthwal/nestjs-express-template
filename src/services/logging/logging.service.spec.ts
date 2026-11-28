import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { CLS_ID, ClsService, ClsServiceManager } from 'nestjs-cls';
import { LoggingService } from './logging.service';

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

  it('should pass the params before the stack and context of errors', () => {
    const error = jest
      .spyOn(ConsoleLogger.prototype, 'error')
      .mockImplementation();

    cls.run(() => {
      cls.set(CLS_ID, '0193b6f0-0000-7000-8000-000000000001');
      cls.set('type', 'COMMAND');
      service.error('Failed', 'Error: Failed\n    at x (file.ts:1:1)');
    });

    expect(error).toHaveBeenCalledWith(
      'Failed',
      {
        executionType: 'COMMAND',
        executionId: '0193b6f0-0000-7000-8000-000000000001',
      },
      'Error: Failed\n    at x (file.ts:1:1)',
      'ExceptionsHandler',
    );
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
});
