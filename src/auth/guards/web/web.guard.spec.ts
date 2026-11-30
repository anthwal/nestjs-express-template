import { Test, TestingModule } from '@nestjs/testing';
import { WebGuard } from './web.guard';
import { AuthService } from '../../services/auth/auth.service';
import { firstValueFrom } from 'rxjs';
import {
  ExecutionContext,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserModel } from '../../../databases/models/user.model';

describe('WebGuard', () => {
  let service: WebGuard;

  const authService = {
    getLoggedInUser: (value: unknown) => value,
  } as unknown as AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebGuard,
        {
          provide: AuthService,
          useValue: authService,
        },
      ],
    }).compile();

    service = module.get<WebGuard>(WebGuard);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return unauthorized when session is not initialized', async () => {
    const request = {};
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };
    let errorThrown = false;

    try {
      await firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      );
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
  });

  it('should return unauthorized when session is initialized but auth is not set', async () => {
    const request = { session: {} };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };
    let errorThrown = false;

    try {
      await firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      );
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
  });

  it('should return unauthorized when auth is set to false', async () => {
    const request = {
      session: {
        auth: { isAuth: false, userId: '0193b6f0-0000-7000-8000-000000000001' },
      },
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };
    let errorThrown = false;

    try {
      await firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      );
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
  });

  it('should return unauthorized when auth is set but user is forced set to null', async () => {
    const request = { session: { auth: { isAuth: true, userId: null } } };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };
    let errorThrown = false;

    try {
      await firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      );
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
  });

  it('should return true when user is found and request being mapped to user', async () => {
    const userId = '0193b6f0-0000-7000-8000-000000000001';
    const request = { session: { auth: { isAuth: true, userId } } };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };

    const user = { id: userId } as unknown as UserModel;

    const findUserSpy = jest
      .spyOn(authService, 'getLoggedInUser')
      .mockReturnValueOnce(Promise.resolve(user));

    expect(
      await firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      ),
    ).toEqual(true);

    expect(findUserSpy).toHaveBeenCalledWith(request.session.auth.userId);
    expect(request).toEqual(expect.objectContaining({ user }));
  });

  it('should reset the session and throw unauthorized when the lookup throws not found', async () => {
    const userId = '0193b6f0-0000-7000-8000-000000000001';
    const request = {
      session: { auth: { isAuth: true, userId } },
      user: undefined,
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };

    const findUserSpy = jest
      .spyOn(authService, 'getLoggedInUser')
      .mockReturnValueOnce(Promise.reject(new NotFoundException()));

    await expect(
      firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(findUserSpy).toHaveBeenCalledWith(userId);
    expect(request.user).toEqual(undefined);
    expect(request.session.auth).toEqual({ isAuth: false, userId: null });
  });

  it('should reset the session and throw unauthorized when the user no longer exists', async () => {
    const userId = '0193b6f0-0000-7000-8000-000000000001';
    const request = {
      session: { auth: { isAuth: true, userId } },
      user: undefined,
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };

    const findUserSpy = jest
      .spyOn(authService, 'getLoggedInUser')
      .mockResolvedValueOnce(null);

    await expect(
      firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(findUserSpy).toHaveBeenCalledWith(userId);
    expect(request.user).toEqual(undefined);
    expect(request.session.auth).toEqual({ isAuth: false, userId: null });
  });

  it('should return false when user is not found', async () => {
    const userId = '0193b6f0-0000-7000-8000-000000000001';
    const request = { session: { auth: { isAuth: true, userId } } };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };

    const user = { id: userId } as unknown as UserModel;

    const findUserSpy = jest
      .spyOn(authService, 'getLoggedInUser')
      .mockReturnValueOnce(Promise.resolve(user));

    expect(
      await firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      ),
    ).toEqual(true);

    expect(findUserSpy).toHaveBeenCalledWith(request.session.auth.userId);
    expect(request).toEqual(expect.objectContaining({ user }));
  });

  it('should throw default error if find fails with such case', async () => {
    const request = {
      session: {
        auth: { isAuth: true, userId: '0193b6f0-0000-7000-8000-000000000001' },
      },
      user: undefined,
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };

    let errorThrown = false;

    const findUserSpy = jest
      .spyOn(authService, 'getLoggedInUser')
      .mockReturnValueOnce(Promise.reject(new Error()));

    try {
      await firstValueFrom(
        service.canActivate(context as unknown as ExecutionContext),
      );
    } catch (err) {
      if (err instanceof Error) {
        errorThrown = true;
      }
    }

    expect(findUserSpy).toHaveBeenCalledWith(request.session.auth.userId);
    expect(request.user).toEqual(undefined);
    expect(errorThrown).toEqual(true);
  });
});
