import { SessionErrorValidationInterceptor } from './session-error-validation.interceptor';
import { FlashService } from '../../services/flash/flash.service';
import { firstValueFrom, of } from 'rxjs';
import { ExecutionContext } from '@nestjs/common';

// The specs mock connect-flash's request.flash(); this FlashService forwards to that mock
const requestFlash = {
  pull: (request: any, key: string) => request.flash(key),
  add: (request: any, key: string, ...messages: string[]) =>
    request.flash(key, ...messages),
} as unknown as FlashService;

describe('SessionErrorValidationInterceptor', () => {
  let interceptor: SessionErrorValidationInterceptor;

  beforeEach(() => {
    // @nest12-rollback: interceptor = new SessionErrorValidationInterceptor();
    interceptor = new SessionErrorValidationInterceptor(requestFlash);
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('should return original value if response is not type of object', async () => {
    const request = {
      flash: (key: string): unknown => key,
    };

    const flashSpy = jest.spyOn(request, 'flash').mockReturnValueOnce([]);

    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    };

    const next = { handle: () => of(true) };

    expect(
      await firstValueFrom(
        interceptor.intercept(context as unknown as ExecutionContext, next),
      ),
    ).toEqual(true);

    expect(flashSpy).toHaveBeenCalled();
  });

  it('should set empty object when flash message is empty', async () => {
    const request = {
      flash: (key: string): unknown => key,
    };

    const flashSpy = jest.spyOn(request, 'flash').mockReturnValueOnce([]);

    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    };

    const next = { handle: () => of({}) };

    expect(
      await firstValueFrom(
        interceptor.intercept(context as unknown as ExecutionContext, next),
      ),
    ).toEqual(
      expect.objectContaining({
        _errorBag: { all: [], errors: {} },
      }),
    );

    expect(flashSpy).toHaveBeenCalled();
  });

  it('should map validation errors to error bag when session has errors', async () => {
    const request = {
      flash: (key: string): unknown => key,
    };

    const errors = {
      error: ['error value'],
    };

    const flashSpy = jest
      .spyOn(request, 'flash')
      .mockReturnValueOnce([JSON.stringify(errors)]);

    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    };

    const next = { handle: () => of({}) };

    expect(
      await firstValueFrom(
        interceptor.intercept(context as unknown as ExecutionContext, next),
      ),
    ).toEqual(
      expect.objectContaining({
        _errorBag: { all: ['error value'], errors },
      }),
    );

    expect(flashSpy).toHaveBeenCalled();
  });
});
