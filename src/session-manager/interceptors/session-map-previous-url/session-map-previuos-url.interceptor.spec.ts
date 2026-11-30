import { SessionMapPreviousUrlInterceptor } from './session-map-previous-url-interceptor.service';
import { ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';

describe('SessionIntendedUrlInterceptor', () => {
  let interceptor: SessionMapPreviousUrlInterceptor;

  beforeEach(() => {
    interceptor = new SessionMapPreviousUrlInterceptor();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('should set previous url to null if no value is set and request is not correct state', async () => {
    const request: any = {
      session: {},
      // @nest12-rollback: accepts: () => 'json',
      method: 'post',
      // @nest12-rollback: xhr: true,
      // @nest12-rollback: url: '',
      headers: {
        accept: 'application/json',
        'x-requested-with': 'XMLHttpRequest',
      },
      originalUrl: '',
    };

    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    };

    const next = { handle: () => of(true) };

    await firstValueFrom(
      interceptor.intercept(context as unknown as ExecutionContext, next),
    );
    expect(request).toEqual(
      expect.objectContaining({
        session: expect.objectContaining({
          _previous: { url: null },
        }),
      }),
    );
  });

  it('should set previous url to correct value if all conditions passes', async () => {
    const request: any = {
      session: {},
      // @nest12-rollback: accepts: () => 'html',
      method: 'get',
      // @nest12-rollback: xhr: false,
      // @nest12-rollback: url: 'test',
      headers: { accept: 'text/html' },
      originalUrl: 'test',
    };

    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    };

    const next = { handle: () => of(true) };

    await firstValueFrom(
      interceptor.intercept(context as unknown as ExecutionContext, next),
    );
    expect(request).toEqual(
      expect.objectContaining({
        session: expect.objectContaining({
          _previous: { url: 'test' },
        }),
      }),
    );
  });

  it('should not change previous url when conditions are not met', async () => {
    const request: any = {
      session: { _previous: { url: 'same' } },
      // @nest12-rollback: accepts: () => 'json',
      method: 'get',
      // @nest12-rollback: xhr: true,
      // @nest12-rollback: url: 'test',
      headers: {
        accept: 'application/json',
        'x-requested-with': 'XMLHttpRequest',
      },
      originalUrl: 'test',
    };

    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    };

    const next = { handle: () => of(true) };

    await firstValueFrom(
      interceptor.intercept(context as unknown as ExecutionContext, next),
    );
    expect(request).toEqual(
      expect.objectContaining({
        session: expect.objectContaining({
          _previous: { url: 'same' },
        }),
      }),
    );
  });
});
