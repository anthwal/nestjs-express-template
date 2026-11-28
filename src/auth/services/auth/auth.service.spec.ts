import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UserRepoService } from '../../../user/services/user-repo/user-repo.service';
import { HashEncryptService } from '../hash-encrypt/hash-encrypt.service';
import { UserModel } from '../../../databases/models/user.model';
import { ConfigService } from '@nestjs/config';
import { AccessTokenRepoService } from '../oauth/access-token-repo/access-token-repo.service';
import { JwtService } from '@nestjs/jwt';
import { AccessTokenModel } from '../../../databases/models/oauth/access-token.model';
import { RefreshTokenRepoService } from '../oauth/refresh-token-repo/refresh-token-repo.service';
import { RefreshTokenModel } from '../../../databases/models/oauth/refresh-token.model';

const FakedEmail = 'email@email.com';

type SessionCallback = (err?: unknown) => void;
type MappedSession = Parameters<AuthService['mapSessionWithUser']>[0];
describe('AuthService', () => {
  let service: AuthService;
  let hashService: HashEncryptService;

  const configService: ConfigService = {} as any;
  const accessTokenRepo: AccessTokenRepoService = {
    findForActiveState: (value: unknown) => value,
  } as any;
  const jwtService: JwtService = {
    decode: (value: unknown) => value,
    verifyAsync: (value: unknown) => value,
  } as any;

  const userRepo: UserRepoService = {
    findByEmail: (value: unknown) => value,
    find: (value: unknown) => value,
  } as any;

  const refreshTokenRepo: RefreshTokenRepoService = {
    find: (value: unknown) => value,
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UserRepoService,
          useValue: userRepo,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
        {
          provide: AccessTokenRepoService,
          useValue: accessTokenRepo,
        },
        {
          provide: JwtService,
          useValue: jwtService,
        },
        {
          provide: RefreshTokenRepoService,
          useValue: refreshTokenRepo,
        },
        HashEncryptService,
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    hashService = module.get<HashEncryptService>(HashEncryptService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return user when user is found and hash passes', async () => {
    const user: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
      password: await hashService.createHash('password'),
    } as any;
    const findByEmailSpy = jest
      .spyOn(userRepo, 'findByEmail')
      .mockReturnValueOnce(Promise.resolve(user));

    expect(await service.validateForPassword(user.email, 'password')).toEqual(
      user,
    );
    expect(findByEmailSpy).toHaveBeenCalledWith(user.email);
  });

  it('should return null when user is not found', async () => {
    const user: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
      password: await hashService.createHash('password'),
    } as any;

    const findByEmailSpy = jest
      .spyOn(userRepo, 'findByEmail')
      .mockReturnValueOnce(Promise.resolve(null));

    expect(await service.validateForPassword(user.email, 'password')).toEqual(
      null,
    );
    expect(findByEmailSpy).toHaveBeenCalledWith(user.email);
  });

  it('should return null when password hash do not match', async () => {
    const user: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
      password: await hashService.createHash('passwordNotMatch'),
    } as any;

    const findByEmailSpy = jest
      .spyOn(userRepo, 'findByEmail')
      .mockReturnValueOnce(Promise.resolve(user));

    expect(await service.validateForPassword(user.email, 'password')).toEqual(
      null,
    );
    expect(findByEmailSpy).toHaveBeenCalledWith(user.email);
  });

  it('should return the user model form service for the user id', async () => {
    const user: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
      password: 'passwordHash',
    } as any;

    const findSpy = jest
      .spyOn(userRepo, 'find')
      .mockReturnValueOnce(Promise.resolve(user));

    expect(await service.getLoggedInUser(user.id)).toEqual(user);
    expect(findSpy).toHaveBeenCalledWith(user.id);
  });

  it('should return null for the user id when the user does not exist', async () => {
    const findSpy = jest
      .spyOn(userRepo, 'find')
      .mockReturnValueOnce(Promise.resolve(null));

    expect(await service.getLoggedInUser('missing')).toEqual(null);
    expect(findSpy).toHaveBeenCalledWith('missing');
  });

  it('should map user to session', async () => {
    const session = {
      save: jest.fn<void, [SessionCallback]>(),
      regenerate: jest.fn<void, [SessionCallback]>(),
    };

    const regenerateSpy = jest
      .spyOn(session, 'regenerate')
      .mockImplementation((callback) => {
        callback();
      });

    const saveSpy = jest
      .spyOn(session, 'save')
      .mockImplementation((callback) => {
        callback();
      });

    const user: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
    } as any;
    await service.mapSessionWithUser(session as unknown as MappedSession, user);
    expect(session).toEqual(
      expect.objectContaining({
        auth: { isAuth: true, userId: user.id },
      }),
    );
    expect(regenerateSpy).toHaveBeenCalled();
    expect(saveSpy).toHaveBeenCalled();
  });

  it('should throw error when mapping of user to session fails to be saved', async () => {
    const session = {
      save: jest.fn<void, [SessionCallback]>(),
      regenerate: jest.fn<void, [SessionCallback]>(),
    };

    const saveSpy = jest
      .spyOn(session, 'save')
      .mockImplementation((callback) => {
        callback('errorPassed');
      });

    const regenerateSpy = jest
      .spyOn(session, 'regenerate')
      .mockImplementation((callback) => {
        callback();
      });

    const user: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
    } as any;
    let errorThrown = false;
    try {
      await service.mapSessionWithUser(
        session as unknown as MappedSession,
        user,
      );
    } catch (err) {
      if (err === 'errorPassed') {
        errorThrown = true;
      }
    }
    expect(saveSpy).toHaveBeenCalled();
    expect(errorThrown).toEqual(true);
    expect(regenerateSpy).toHaveBeenCalled();
  });

  it('should return user when searching for user by token', async () => {
    const userId = '0193b6f0-0000-7000-8000-000000000001';
    const decodeSpy = jest
      .spyOn(jwtService, 'verifyAsync')
      .mockResolvedValue('decoded' as unknown as object);
    const token: AccessTokenModel = { id: 'id', user_id: userId } as any;
    const user: UserModel = { id: userId } as any;
    const findActiveToken = jest
      .spyOn(accessTokenRepo, 'findForActiveState')
      .mockReturnValue(Promise.resolve(token));

    const loggedInUserSpy = jest
      .spyOn(service, 'getLoggedInUser')
      .mockReturnValue(Promise.resolve(user));

    expect(await service.findUserByToken('token')).toEqual(user);
    expect(decodeSpy).toHaveBeenCalledWith('token', {
      algorithms: ['RS256'],
    });
    expect(findActiveToken).toHaveBeenCalledWith('decoded');
    expect(loggedInUserSpy).toHaveBeenCalledWith(token.user_id);
  });

  it('should return null when the user of the token no longer exists', async () => {
    const decodeSpy = jest
      .spyOn(jwtService, 'verifyAsync')
      .mockResolvedValue('decoded' as unknown as object);
    const token: AccessTokenModel = {
      id: 'id',
      user_id: '0193b6f0-0000-7000-8000-000000000001',
    } as any;
    const findActiveToken = jest
      .spyOn(accessTokenRepo, 'findForActiveState')
      .mockReturnValue(Promise.resolve(token));

    const loggedInUserSpy = jest
      .spyOn(service, 'getLoggedInUser')
      .mockResolvedValue(null);

    expect(await service.findUserByToken('token')).toEqual(null);
    expect(decodeSpy).toHaveBeenCalledWith('token', {
      algorithms: ['RS256'],
    });
    expect(findActiveToken).toHaveBeenCalledWith('decoded');
    expect(loggedInUserSpy).toHaveBeenCalledWith(token.user_id);
  });

  it('should return null when access token is not mapped to user', async () => {
    const decodeSpy = jest
      .spyOn(jwtService, 'verifyAsync')
      .mockResolvedValue('decoded' as unknown as object);
    const token: AccessTokenModel = { id: 'id', user_id: null } as any;
    const findActiveToken = jest
      .spyOn(accessTokenRepo, 'findForActiveState')
      .mockReturnValue(Promise.resolve(token));

    expect(await service.findUserByToken('token')).toEqual(null);
    expect(decodeSpy).toHaveBeenCalledWith('token', {
      algorithms: ['RS256'],
    });
    expect(findActiveToken).toHaveBeenCalledWith('decoded');
  });

  it('should return refresh token from hashed token', async () => {
    const decodeSpy = jest
      .spyOn(jwtService, 'verifyAsync')
      .mockResolvedValue('token' as unknown as object);
    const refreshToken: RefreshTokenModel = { id: 'token' } as any;
    const findSpy = jest
      .spyOn(refreshTokenRepo, 'find')
      .mockReturnValue(Promise.resolve(refreshToken));

    expect(await service.findRefreshToken('hashed')).toEqual(refreshToken);
    expect(decodeSpy).toHaveBeenCalledWith('hashed', {
      algorithms: ['RS256'],
    });
    expect(findSpy).toHaveBeenCalledWith('token');
  });
});
