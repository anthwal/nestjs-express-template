import { ExecutionContext } from '@nestjs/common';
import { OldInputsInterceptor } from './old-inputs.interceptor';
import { firstValueFrom, of } from 'rxjs';
import { FlashService } from '../../services/flash/flash.service';

/** A request with connect-flash's request.flash(), which the specs spy on */
interface FlashRequest {
  flash: (key: string, ...messages: string[]) => string[];
}
const flashRequest = (): FlashRequest => ({
  flash: (): string[] => [],
});
const httpContext = (request: FlashRequest) =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

// The specs mock connect-flash's request.flash(); this FlashService forwards to that mock
const requestFlash = {
  pull: (request: FlashRequest, key: string) => request.flash(key),
  add: (request: FlashRequest, key: string, ...messages: string[]) =>
    request.flash(key, ...messages),
} as unknown as FlashService;

describe('OldInputsInterceptor', () => {
  let interceptor: OldInputsInterceptor;

  beforeEach(() => {
    // @nest12-rollback: interceptor = new OldInputsInterceptor();
    interceptor = new OldInputsInterceptor(requestFlash);
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('should  map empty object to _oldInput when flash does not contain any input', async () => {
    const request = flashRequest();
    const context = httpContext(request);

    const next = { handle: () => of({}) };

    const flashSpy = jest.spyOn(request, 'flash').mockReturnValueOnce([]);

    expect(await firstValueFrom(interceptor.intercept(context, next))).toEqual(
      expect.objectContaining({
        _oldInputs: {},
      }),
    );

    expect(flashSpy).toHaveBeenCalled();
  });

  it('should not map property _oldInput when template value is not an object', async () => {
    const request = flashRequest();
    const context = httpContext(request);

    const next = { handle: () => of(true) };

    const flashSpy = jest.spyOn(request, 'flash').mockReturnValueOnce([]);

    expect(await firstValueFrom(interceptor.intercept(context, next))).toEqual(
      true,
    );

    expect(flashSpy).toHaveBeenCalled();
  });

  it('should map correct old inputs to template when found', async () => {
    const request = flashRequest();

    const oldInput = { input: true };

    const context = httpContext(request);

    const next = { handle: () => of({}) };

    const flashSpy = jest
      .spyOn(request, 'flash')
      .mockReturnValueOnce([JSON.stringify(oldInput)]);

    expect(await firstValueFrom(interceptor.intercept(context, next))).toEqual(
      expect.objectContaining({
        _oldInputs: oldInput,
      }),
    );

    expect(flashSpy).toHaveBeenCalled();
  });

  it('should map correct old inputs to template when found but with incorrect', async () => {
    const request = flashRequest();

    const oldInput = 'sample';

    const context = httpContext(request);

    const next = { handle: () => of({}) };

    const flashSpy = jest
      .spyOn(request, 'flash')
      .mockReturnValueOnce([JSON.stringify(oldInput)]);

    expect(await firstValueFrom(interceptor.intercept(context, next))).toEqual(
      expect.objectContaining({
        _oldInputs: {},
      }),
    );

    expect(flashSpy).toHaveBeenCalled();
  });

  it('should return template context without mapping old input when template context is not object', async () => {
    const request = flashRequest();

    const oldInput = 'sample';

    const context = httpContext(request);

    const next = { handle: () => of(null) };

    const flashSpy = jest
      .spyOn(request, 'flash')
      .mockReturnValueOnce([JSON.stringify(oldInput)]);

    expect(await firstValueFrom(interceptor.intercept(context, next))).toEqual(
      expect.not.objectContaining({
        _oldInputs: {},
      }),
    );

    expect(flashSpy).toHaveBeenCalled();
  });
});
