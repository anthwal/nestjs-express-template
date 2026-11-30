import { ProofKeyExchangeGrantType } from './proof-key-exchange.grant-type';
import { Test, TestingModule } from '@nestjs/testing';
import { UnprocessableEntityException } from '@nestjs/common';
import { GrantTypes } from '../grant-type-implementation';
import { AccessTokenDto } from '../../dtos/access-token.dto';
import { AuthorizationChallengeModel } from '../../../databases/models/oauth/authorization-challenge.model';
import { AuthorizationChallengeRepoService } from '../../services/authorization-challenge-repo/authorization-challenge-repo.service';

describe('ProofKeyExchangeGrantType', () => {
  let service: ProofKeyExchangeGrantType;

  const authorizationRepo = {
    verifyChallenge: () => Promise.resolve(false),
  } as unknown as AuthorizationChallengeRepoService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProofKeyExchangeGrantType,
        {
          provide: AuthorizationChallengeRepoService,
          useValue: authorizationRepo,
        },
      ],
    }).compile();

    service = await module.resolve<ProofKeyExchangeGrantType>(
      ProofKeyExchangeGrantType,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should give the user and client of a verified PKCE code', async () => {
    const challenge = {
      user: { id: 'user' },
      client: { id: 'client', grant_type: GrantTypes.PKCE },
    } as unknown as AuthorizationChallengeModel;
    jest
      .spyOn(authorizationRepo, 'verifyChallenge')
      .mockResolvedValue(challenge);

    expect(
      await service.validate({
        code: 'code',
        code_verifier: 'verifier',
      } as Required<AccessTokenDto>),
    ).toEqual({ user: challenge.user, client: challenge.client });
  });

  it.each([
    ['a failed code check', false],
    [
      'a client registered for another grant',
      { user: {}, client: { grant_type: GrantTypes.AuthorizationCode } },
    ],
  ])('should reject %s', async (_, challenge) => {
    jest
      .spyOn(authorizationRepo, 'verifyChallenge')
      .mockResolvedValue(challenge as AuthorizationChallengeModel | false);

    await expect(
      service.validate({
        code: 'code',
        code_verifier: 'verifier',
      } as Required<AccessTokenDto>),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
