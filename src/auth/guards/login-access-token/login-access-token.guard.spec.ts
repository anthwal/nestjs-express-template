import { LoginAccessTokenGuard } from './login-access-token.guard';
import {
  ExecutionContext,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

describe('LoginAccessTokenGuard', () => {
  let guard: LoginAccessTokenGuard;
  const context = {} as ExecutionContext;

  beforeEach(() => {
    guard = new LoginAccessTokenGuard();
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should throw unprocessable error on receiving unauthorized exception', () => {
    let errorThrown = false;

    try {
      guard.handleRequest(new UnauthorizedException(), true, false, context);
    } catch (err) {
      if (err instanceof UnprocessableEntityException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
  });

  it('should throw unprocessable error on receiving unprocessable exception without changes', () => {
    let errorThrown = false;
    const error = new UnprocessableEntityException();
    try {
      guard.handleRequest(error, true, false, context);
    } catch (err) {
      if (err instanceof UnprocessableEntityException && err === error) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
  });

  it('should continue to process with normal flow if all things are correct', () => {
    const superHandleSpy = jest
      .spyOn(AuthGuard('accessToken').prototype, 'handleRequest')
      .mockReturnValueOnce(true);

    expect(guard.handleRequest(false, true, true, context, true)).toEqual(true);
    expect(superHandleSpy).toHaveBeenCalledWith(
      false,
      true,
      true,
      context,
      true,
    );
  });
});
