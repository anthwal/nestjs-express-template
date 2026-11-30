import { Test, TestingModule } from '@nestjs/testing';
import { EventRegisterCallbackService } from './event-register-callback.service';
import type { Transaction } from 'sequelize';

describe('EventRegisterCallbackService', () => {
  let service: EventRegisterCallbackService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EventRegisterCallbackService],
    }).compile();

    service = module.get<EventRegisterCallbackService>(
      EventRegisterCallbackService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should execute transaction callback if transaction if provided', async () => {
    let callbackCalled = false;
    let afterCommitCalled = false;
    const callback = async () => {
      callbackCalled = true;
    };

    const transaction = {
      afterCommit: (handler: () => Promise<void>) => {
        afterCommitCalled = true;
        void handler();
      },
    } as unknown as Transaction;
    expect(
      service.registerEventCallBacks(callback, transaction),
    ).toBeUndefined();
    expect(afterCommitCalled).toEqual(true);
    expect(callbackCalled).toEqual(true);
  });

  it('should execute transaction callback if transaction if provided', async () => {
    let callbackCalled = false;
    const callback = async () => {
      callbackCalled = true;
    };

    expect(service.registerEventCallBacks(callback)).toBeUndefined();
    expect(callbackCalled).toEqual(true);
  });
});
