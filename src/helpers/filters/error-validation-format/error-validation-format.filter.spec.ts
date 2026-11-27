import { ArgumentsHost, UnprocessableEntityException } from '@nestjs/common';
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

  const httpHost = (accept: string, body: object, referrer?: string) => {
    const session = {
      flash: { [SESSION_VALIDATION_ERROR_KEY]: ['stale'] },
      save: (callback: () => void) => callback(),
    };
    const request = {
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
    filter = new ErrorValidationFormatFilter(flash);
  });

  it('should be defined', () => {
    // @nest12-rollback: expect(new ErrorValidationFormatFilter()).toBeDefined();
    expect(filter).toBeDefined();
  });

  it('should flash the errors and inputs, without passwords, and redirect back for pages', () => {
    const { host, response, session } = httpHost(
      'text/html',
      { email: 'not-an-email', password: 'secret', password_confirmation: 's' },
      'http://localhost/login',
    );

    filter.catch(exception(), host);

    expect(session.flash).toEqual({
      // replaces earlier errors instead of adding to them
      [SESSION_VALIDATION_ERROR_KEY]: [
        JSON.stringify({ email: ['email must be an email'] }),
      ],
      [SESSION_VALIDATION_INPUTS]: [JSON.stringify({ email: 'not-an-email' })],
    });
    expect(response.redirect).toHaveBeenCalledWith('http://localhost/login');
  });

  it('should answer JSON requests with the errors and flash nothing', () => {
    const { host, response, session } = httpHost('application/json', {
      email: 'x',
    });

    filter.catch(exception(), host);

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
