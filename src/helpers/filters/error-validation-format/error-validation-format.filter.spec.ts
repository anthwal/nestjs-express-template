import { ArgumentsHost, UnprocessableEntityException } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ErrorValidationFormatFilter } from './error-validation-format.filter';
import { FlashService } from '../../../session-manager/services/flash/flash.service';
import {
  SESSION_VALIDATION_ERROR_KEY,
  SESSION_VALIDATION_INPUTS,
} from '../../../session-manager/constants';

describe('ErrorValidationFormatFilter', () => {
  const flash = new FlashService();
  let filter: ErrorValidationFormatFilter;

  const exception = () =>
    new UnprocessableEntityException(
      [
        {
          property: 'email',
          constraints: { isEmail: 'email must be an email' },
          children: [],
        },
      ],
      'The given data was invalid.',
    );

  const httpAdapter = { status: jest.fn(), render: jest.fn() };

  const httpHost = (
    accept: string,
    body: object,
    referrer?: string,
    method = 'POST',
  ) => {
    const session = {
      flash: { [SESSION_VALIDATION_ERROR_KEY]: ['stale'] },
      save: (callback: () => void) => callback(),
    };
    const request = {
      method,
      headers: { accept },
      body,
      session,
      header: (name: string) => (name === 'referrer' ? referrer : undefined),
    };
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      redirect: jest.fn(),
    };
    const host = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
    return { host, request, response, session };
  };

  beforeEach(() => {
    // @nest12-rollback: new ErrorValidationFormatFilter() (connect-flash on the request)
    httpAdapter.status.mockReset();
    httpAdapter.render.mockReset();
    filter = new ErrorValidationFormatFilter(flash, {
      httpAdapter,
    } as unknown as HttpAdapterHost);
  });

  it('should be defined', () => {
    // @nest12-rollback: expect(new ErrorValidationFormatFilter()).toBeDefined();
    expect(filter).toBeDefined();
  });

  it('should flash the errors and inputs, without passwords, and redirect back for form submissions', async () => {
    const { host, response, session } = httpHost(
      'text/html',
      { email: 'not-an-email', password: 'secret', password_confirmation: 's' },
      'http://localhost/login',
    );

    await filter.catch(exception(), host);

    expect(session.flash).toEqual({
      // replaces earlier errors instead of adding to them
      [SESSION_VALIDATION_ERROR_KEY]: [
        JSON.stringify({ email: ['email must be an email'] }),
      ],
      [SESSION_VALIDATION_INPUTS]: [JSON.stringify({ email: 'not-an-email' })],
    });
    expect(response.redirect).toHaveBeenCalledWith('http://localhost/login');
  });

  it.each(['GET', 'HEAD'])(
    'should render the invalid-request page for %s page requests instead of redirecting back',
    async (method) => {
      const { host, response, session } = httpHost(
        'text/html',
        {},
        'http://localhost/oauth/authorization',
        method,
      );

      await filter.catch(exception(), host);

      expect(httpAdapter.status).toHaveBeenCalledWith(response, 422);
      expect(httpAdapter.render).toHaveBeenCalledWith(
        response,
        'errors/invalid-request',
        { errors: ['email must be an email'] },
      );
      expect(response.redirect).not.toHaveBeenCalled();
      expect(session.flash).toEqual({
        [SESSION_VALIDATION_ERROR_KEY]: ['stale'],
      });
    },
  );

  it('should answer JSON requests with the errors and flash nothing', async () => {
    const { host, response, session } = httpHost('application/json', {
      email: 'x',
    });

    await filter.catch(exception(), host);

    expect(response.status).toHaveBeenCalledWith(422);
    expect(response.json).toHaveBeenCalledWith({
      errors: { email: ['email must be an email'] },
      message: 'The given data was invalid.',
    });
    expect(session.flash).toEqual({
      [SESSION_VALIDATION_ERROR_KEY]: ['stale'],
    });
  });

  it.each([
    ['a non-object body', 'raw text', 'raw text'],
    ['an array body', [1, 2], [1, 2]],
    ['an object body', { name: 'a', current_password: 'b' }, { name: 'a' }],
  ])('should drop only password inputs from %s', (_, body, expected) => {
    expect(filter.flashableInputs(body)).toEqual(expected);
  });
});
