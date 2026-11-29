import { Test, TestingModule } from '@nestjs/testing';
import { AuthorizationChallengeRepoService } from './authorization-challenge-repo.service';
import { getModelToken } from '@nestjs/sequelize';
import { AuthorizationChallengeModel } from '../../../databases/models/oauth/authorization-challenge.model';
import { TransactionProviderService } from '../../../transaction-manager/services/transaction-provider/transaction-provider.service';

describe('AuthorizationChallengeRepoService', () => {
  let service: AuthorizationChallengeRepoService;
  const model = { findByPk: jest.fn() };

  /** A stored challenge (the code) of a client */
  const storedChallenge = (client: { id: string; is_revoked: boolean }) => ({
    challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    algorithm: 'sha256',
    client,
    destroy: jest.fn(),
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthorizationChallengeRepoService,
        {
          provide: getModelToken(AuthorizationChallengeModel),
          useValue: model,
        },
        {
          provide: TransactionProviderService,
          useValue: {
            createManaged: (callback: (transaction: unknown) => unknown) =>
              callback('transaction'),
          },
        },
      ],
    }).compile();

    service = module.get<AuthorizationChallengeRepoService>(
      AuthorizationChallengeRepoService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it.each([
    ['its own, active client', 'client', false, true],
    ['another client', 'other-client', false, false],
    ['its client after it was revoked', 'client', true, false],
  ])(
    'should accept an authorization code exchanged by %s only when valid',
    async (_, clientId, revoked, accepted) => {
      const record = storedChallenge({ id: 'client', is_revoked: revoked });
      model.findByPk.mockResolvedValue(record);

      expect(await service.verifyWithClientId('code', clientId)).toEqual(
        accepted ? record : false,
      );
      expect(record.destroy).toHaveBeenCalled();
    },
  );

  it.each([
    [
      'the right verifier, active client',
      'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      false,
      true,
    ],
    ['a wrong verifier', 'wrong-verifier', false, false],
    [
      'the right verifier, revoked client',
      'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      true,
      false,
    ],
  ])(
    'should verify a PKCE code with %s',
    async (_, verifier, revoked, accepted) => {
      const record = storedChallenge({ id: 'client', is_revoked: revoked });
      model.findByPk.mockResolvedValue(record);

      expect(await service.verifyChallenge('code', verifier)).toEqual(
        accepted ? record : false,
      );
      expect(record.destroy).toHaveBeenCalled();
    },
  );
});
