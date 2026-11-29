import { AuthorizationCodeGrantType } from './authorization-code.grant-type';
import { AuthorizationChallengeRepoService } from '../../services/authorization-challenge-repo/authorization-challenge-repo.service';
import { Test, TestingModule } from '@nestjs/testing';
import { UnprocessableEntityException } from '@nestjs/common';
import { GrantTypes } from '../grant-type-implementation';
import { AccessTokenDto } from '../../dtos/access-token.dto';
import { AuthorizationChallengeModel } from '../../../databases/models/oauth/authorization-challenge.model';

describe('AuthorizationCodeGrantType', () => {
  let service: AuthorizationCodeGrantType;

  const authChallengeRepo = {
    verifyWithClientId: () => Promise.resolve(false),
  } as unknown as AuthorizationChallengeRepoService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthorizationCodeGrantType,
        {
          provide: AuthorizationChallengeRepoService,
          useValue: authChallengeRepo,
        },
      ],
    }).compile();

    service = await module.resolve<AuthorizationCodeGrantType>(
      AuthorizationCodeGrantType,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should check the code with the client id and secret, and give its user and client', async () => {
    const challenge = {
      user: { id: 'user' },
      client: { id: 'client', grant_type: GrantTypes.AuthorizationCode },
    } as unknown as AuthorizationChallengeModel;
    const verifySpy = jest
      .spyOn(authChallengeRepo, 'verifyWithClientId')
      .mockResolvedValue(challenge);

    expect(
      await service.validate({
        code: 'code',
        client_id: 'client',
        client_secret: 'secret',
      } as Required<AccessTokenDto>),
    ).toEqual({ user: challenge.user, client: challenge.client });
    expect(verifySpy).toHaveBeenCalledWith('code', 'client', 'secret');
  });

  it.each([
    ['an invalid code or client credentials', false],
    [
      'a client registered for another grant',
      { user: {}, client: { grant_type: GrantTypes.ImplicitPassword } },
    ],
  ])('should reject %s', async (_, challenge) => {
    jest
      .spyOn(authChallengeRepo, 'verifyWithClientId')
      .mockResolvedValue(challenge as AuthorizationChallengeModel | false);

    await expect(
      service.validate({
        code: 'code',
        client_id: 'client',
        client_secret: 'secret',
      } as Required<AccessTokenDto>),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
