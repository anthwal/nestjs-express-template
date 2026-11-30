import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AuthorizationChallengeRepoService } from './authorization-challenge-repo.service';
import { getModelToken } from '@nestjs/sequelize';
import { AuthorizationChallengeModel } from '../../../databases/models/oauth/authorization-challenge.model';
import { TransactionProviderService } from '../../../transaction-manager/services/transaction-provider/transaction-provider.service';

describe('AuthorizationChallengeRepoService', () => {
  let service: AuthorizationChallengeRepoService;
  const model = { findByPk: jest.fn() };

  /** A stored challenge (the code), issued `ageMinutes` ago to a client */
  const storedChallenge = (
    client: { id: string; secret: string | null; is_revoked: boolean },
    ageMinutes = 1,
  ) => ({
    challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    algorithm: 'sha256',
    created_at: new Date(Date.now() - ageMinutes * 60 * 1000),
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
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: () => ({ authorizationCodeLifetime: 10 * 60 * 1000 }),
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

  it('should accept an authorization code exchanged by its client with its secret', async () => {
    const record = storedChallenge({
      id: 'client',
      secret: 'client-secret',
      is_revoked: false,
    });
    model.findByPk.mockResolvedValue(record);

    expect(
      await service.verifyWithClientId('code', 'client', 'client-secret'),
    ).toEqual(record);
    expect(record.destroy).toHaveBeenCalled();
  });

  it.each([
    ['another client', 'other-client', 'client-secret', false, 1],
    ['a wrong secret', 'client', 'wrong-secret', false, 1],
    ['a secret of another length', 'client', 'client-secret-x', false, 1],
    ['its client after it was revoked', 'client', 'client-secret', true, 1],
    ['a code older than its lifetime', 'client', 'client-secret', false, 11],
  ])(
    'should reject an authorization code exchanged with %s, consuming it anyway',
    async (_, clientId, secret, revoked, ageMinutes) => {
      const record = storedChallenge(
        { id: 'client', secret: 'client-secret', is_revoked: revoked },
        ageMinutes,
      );
      model.findByPk.mockResolvedValue(record);

      expect(await service.verifyWithClientId('code', clientId, secret)).toBe(
        false,
      );
      expect(record.destroy).toHaveBeenCalled();
    },
  );

  it('should reject an authorization code of a client without a secret', async () => {
    model.findByPk.mockResolvedValue(
      storedChallenge({ id: 'client', secret: null, is_revoked: false }),
    );

    expect(await service.verifyWithClientId('code', 'client', '')).toBe(false);
  });

  it('should verify a PKCE code with the right verifier', async () => {
    const record = storedChallenge({
      id: 'client',
      secret: null,
      is_revoked: false,
    });
    model.findByPk.mockResolvedValue(record);

    expect(
      await service.verifyChallenge(
        'code',
        'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      ),
    ).toEqual(record);
    expect(record.destroy).toHaveBeenCalled();
  });

  it.each([
    ['a wrong verifier', 'wrong-verifier', false, 1],
    [
      'a revoked client',
      'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      true,
      1,
    ],
    [
      'a code older than its lifetime',
      'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      false,
      11,
    ],
  ])(
    'should reject a PKCE code with %s, consuming it anyway',
    async (_, verifier, revoked, ageMinutes) => {
      const record = storedChallenge(
        { id: 'client', secret: null, is_revoked: revoked },
        ageMinutes,
      );
      model.findByPk.mockResolvedValue(record);

      expect(await service.verifyChallenge('code', verifier)).toBe(false);
      expect(record.destroy).toHaveBeenCalled();
    },
  );
});
