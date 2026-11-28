import { RedirectFromLoginFilter } from './redirect-to-login.filter';
import {
  ArgumentsHost,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { IntendManagerService } from '../../services/intend-manager/intend-manager.service';

// @nest12-rollback: const DefaultValue = 'will-not-match';
// Requests are mocked as the Node adapter delivers them: negotiation reads the
// Accept / X-Requested-With headers (Express' req.accepts()/req.xhr don't exist).
describe('RedirectToLoginFilter', () => {
  let filter: RedirectFromLoginFilter;
  const intendManager: IntendManagerService = {
    getUrl: (value: unknown) => value,
    setUrl: (value: unknown) => value,
  } as any;

  beforeEach(() => {
    filter = new RedirectFromLoginFilter(intendManager);
  });

  it('should be defined', () => {
    expect(filter).toBeDefined();
  });

  it('should redirect to login route when request is not json/ajax', () => {
    const request = {
      // @nest12-rollback: xhr: false,
      // @nest12-rollback: accepts: () => DefaultValue,
      headers: { accept: 'text/html' },
      method: 'GET',
      // @nest12-rollback: url: 'currentUrl',
      originalUrl: 'currentUrl',
      session: { save: (callback: () => void): unknown => callback },
    };
    const response = {
      redirect: (value: string) => value,
    };
    const host = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    };
    const exception = new UnauthorizedException();

    const redirectSpy = jest.spyOn(response, 'redirect');
    const getUrlSpy = jest
      .spyOn(intendManager, 'getUrl')
      .mockReturnValueOnce('currentIntend');
    const setUrlSpy = jest.spyOn(intendManager, 'setUrl').mockImplementation();
    const saveSpy = jest
      .spyOn(request.session, 'save')
      .mockImplementation((callback: () => void) => callback());

    filter.catch(exception, host as unknown as ArgumentsHost);
    expect(getUrlSpy).not.toHaveBeenCalledWith(request);
    // @nest12-rollback: expect(setUrlSpy).toHaveBeenCalledWith(request, request.url);
    expect(setUrlSpy).toHaveBeenCalledWith(request, request.originalUrl);
    expect(redirectSpy).toHaveBeenCalledWith('/');
    expect(saveSpy).toHaveBeenCalled();
  });

  it('should redirect to login route when request is not json/ajax but not set intend url to null when method is post', () => {
    const request = {
      // @nest12-rollback: xhr: false,
      // @nest12-rollback: accepts: () => DefaultValue,
      headers: { accept: 'text/html' },
      method: 'POST',
      // @nest12-rollback: url: 'currentUrl',
      originalUrl: 'currentUrl',
      session: { save: (callback: () => void): unknown => callback },
    };
    const response = {
      redirect: (value: string) => value,
    };
    const host = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    };
    const exception = new UnauthorizedException();

    const redirectSpy = jest.spyOn(response, 'redirect');
    const getUrlSpy = jest
      .spyOn(intendManager, 'getUrl')
      .mockReturnValueOnce('currentIntend');
    const setUrlSpy = jest.spyOn(intendManager, 'setUrl').mockImplementation();
    const saveSpy = jest
      .spyOn(request.session, 'save')
      .mockImplementation((callback: () => void) => callback());

    filter.catch(exception, host as unknown as ArgumentsHost);
    expect(getUrlSpy).not.toHaveBeenCalledWith(request);
    expect(setUrlSpy).toHaveBeenCalledWith(request, null);
    expect(redirectSpy).toHaveBeenCalledWith('/');
    expect(saveSpy).toHaveBeenCalled();
  });

  it('should return json when set to xhr and method is get', () => {
    // @nest12-rollback: const request = { xhr: true, accepts: () => DefaultValue };
    const request = {
      headers: { accept: 'text/html', 'x-requested-with': 'XMLHttpRequest' },
    };
    const response = {
      status: (value: number): unknown => value,
      json: (value: unknown) => value,
      url: 'url',
      method: 'get',
      session: {},
    };
    const host = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    };
    const exception = new UnauthorizedException();
    const statusSpy = jest.spyOn(response, 'status').mockReturnValue(response);
    const jsonSpy = jest.spyOn(response, 'json');

    filter.catch(exception, host as unknown as ArgumentsHost);
    expect(statusSpy).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(jsonSpy).toHaveBeenCalledWith({
      errors: { error: [exception.message] },
      message: exception.message,
    });
  });

  it('should return json when set to json', () => {
    // @nest12-rollback: const request = { xhr: false, accepts: () => 'json' };
    const request = { headers: { accept: 'application/json' } };
    const response = {
      status: (value: number): unknown => value,
      json: (value: unknown) => value,
    };
    const host = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    };
    const exception = new UnauthorizedException();
    const statusSpy = jest.spyOn(response, 'status').mockReturnValue(response);
    const jsonSpy = jest.spyOn(response, 'json');

    filter.catch(exception, host as unknown as ArgumentsHost);
    expect(statusSpy).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(jsonSpy).toHaveBeenCalledWith({
      errors: { error: [exception.message] },
      message: exception.message,
    });
  });
});
