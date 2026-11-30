import { ImplicitPasswordGrantType } from './implicit-password.grant-type';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../../services/auth/auth.service';
import { ClientRepoService } from '../../services/oauth/client-repo/client-repo.service';
import { UnprocessableEntityException } from '@nestjs/common';
import { GrantTypes } from '../grant-type-implementation';
import { AccessTokenDto } from '../../dtos/access-token.dto';
import { ClientModel } from '../../../databases/models/oauth/client.model';
import { UserModel } from '../../../databases/models/user.model';

describe('ImplicitPasswordGrantType', () => {
  let service: ImplicitPasswordGrantType;

  const authService = {
    validateForPassword: () => Promise.resolve(null),
  } as unknown as AuthService;
  const clientRepo = {
    findForIdAndSecret: () => Promise.resolve(null),
  } as unknown as ClientRepoService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImplicitPasswordGrantType,
        {
          provide: ClientRepoService,
          useValue: clientRepo,
        },
        {
          provide: AuthService,
          useValue: authService,
        },
      ],
    }).compile();

    service = await module.resolve<ImplicitPasswordGrantType>(
      ImplicitPasswordGrantType,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should give the user and client for a password client', async () => {
    const client = {
      id: 'client',
      grant_type: GrantTypes.ImplicitPassword,
    } as ClientModel;
    const user = { id: 'user' } as UserModel;
    jest.spyOn(clientRepo, 'findForIdAndSecret').mockResolvedValue(client);
    jest.spyOn(authService, 'validateForPassword').mockResolvedValue(user);

    expect(
      await service.validate({
        client_id: 'client',
        client_secret: 'secret',
        email: 'user@example.com',
        password: 'password',
      } as Required<AccessTokenDto>),
    ).toEqual({ user, client });
  });

  it.each([GrantTypes.PKCE, GrantTypes.AuthorizationCode])(
    'should reject a client registered for the %s grant',
    async (grantType) => {
      jest.spyOn(clientRepo, 'findForIdAndSecret').mockResolvedValue({
        id: 'client',
        grant_type: grantType,
      } as ClientModel);

      const validateForPasswordSpy = jest.spyOn(
        authService,
        'validateForPassword',
      );

      await expect(
        service.validate({
          client_id: 'client',
          client_secret: 'secret',
          email: 'user@example.com',
          password: 'password',
        } as Required<AccessTokenDto>),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(validateForPasswordSpy).not.toHaveBeenCalled();
    },
  );
});
