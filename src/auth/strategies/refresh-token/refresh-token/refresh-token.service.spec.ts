import { Test, TestingModule } from '@nestjs/testing';
import { RefreshTokenService } from './refresh-token.service';
import { AuthService } from '../../../services/auth/auth.service';
import {
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
// @nest12-rollback: import { Request } from 'express';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { RefreshTokenDto } from '../../../dtos/refresh-token.dto';
import { RefreshTokenModel } from '../../../../databases/models/oauth/refresh-token.model';
import { Allow, IsNotEmpty } from 'class-validator';
import mockdate from 'mockdate';
import moment from 'moment';
import { ClientRepoService } from '../../../services/oauth/client-repo/client-repo.service';
import { ClientModel } from '../../../../databases/models/oauth/client.model';
import { GrantTypes } from '../../../grant-types/grant-type-implementation';

class PassValidation {
  // class-validator 0.14+ rejects classes without any validation metadata (forbidUnknownValues)
  @Allow()
  public content: any;

  constructor(content: any) {
    this.content = content;
  }
}

class FailValidation {
  @IsNotEmpty()
  public id: any;

  constructor(public content: any) {}
}

const AcceptApplicationJson = 'application/json';
type DtoClass = Parameters<RefreshTokenService['validateContent']>[1];
describe('RefreshTokenService', () => {
  let service: RefreshTokenService;

  const authService: AuthService = {
    findRefreshToken: (value: unknown) => value,
  } as any;

  const clientRepo: ClientRepoService = {
    findForIdAndSecret: (value: unknown) => value,
    findActive: (value: unknown) => value,
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefreshTokenService,
        {
          provide: AuthService,
          useValue: authService,
        },
        {
          provide: ClientRepoService,
          useValue: clientRepo,
        },
      ],
    }).compile();

    service = module.get<RefreshTokenService>(RefreshTokenService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should throw not found exception if headers are not correct', async () => {
    const request: Request = {
      headers: { accept: 'fail' },
    } as any;

    let errorThrown = false;

    try {
      await service.validate(request);
    } catch (err) {
      if (err instanceof NotFoundException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
  });

  it('should return refresh token when found', async () => {
    const request: Request = {
      headers: { accept: AcceptApplicationJson },
      body: { test: 'test' },
    } as any;

    const client: ClientModel = { id: 'client', secret: 'secret' } as any;

    const dto = Object.assign(new RefreshTokenDto(), {
      refresh_token: 'token',
      client_id: client.id,
      client_secret: client.secret,
    });

    const validateContentSpy = jest
      .spyOn(service, 'validateContent')
      .mockReturnValue(Promise.resolve(dto));

    const findClientSpy = jest
      .spyOn(clientRepo, 'findForIdAndSecret')
      .mockReturnValue(Promise.resolve(client));

    const token: RefreshTokenModel = {
      id: 'refresh-token-id',
      $get: () => Promise.resolve({ client_id: 'client' }),
    } as any;

    const findTokenSpy = jest
      .spyOn(authService, 'findRefreshToken')
      .mockReturnValue(Promise.resolve(token));

    expect(await service.validate(request)).toEqual(token);
    expect(validateContentSpy).toHaveBeenCalledWith(
      request.body,
      expect.anything(),
    );

    expect(findTokenSpy).toHaveBeenCalledWith(dto.refresh_token);
    expect(findClientSpy).toHaveBeenCalledWith(
      dto.client_id,
      dto.client_secret,
    );
  });

  it('should throw unauthorized exception when refresh token not found', async () => {
    const request: Request = {
      headers: { accept: AcceptApplicationJson },
      body: { test: 'test' },
    } as any;

    const dto = Object.assign(new RefreshTokenDto(), {
      refresh_token: 'token',
      client_id: 'client',
      client_secret: 'secret',
    });
    jest
      .spyOn(clientRepo, 'findForIdAndSecret')
      .mockResolvedValue({ id: 'client', secret: 'secret' } as ClientModel);
    const validateContentSpy = jest
      .spyOn(service, 'validateContent')
      .mockReturnValue(Promise.resolve(dto));

    const findTokenSpy = jest
      .spyOn(authService, 'findRefreshToken')
      .mockReturnValue(Promise.resolve(null));

    let errorThrown = false;
    try {
      await service.validate(request);
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
    expect(validateContentSpy).toHaveBeenCalledWith(
      request.body,
      expect.anything(),
    );

    expect(findTokenSpy).toHaveBeenCalledWith(dto.refresh_token);
  });

  it('should pass validation when valid body is passed', async () => {
    const result = await service.validateContent(
      { content: 'value' },
      PassValidation as unknown as DtoClass,
    );
    expect(result instanceof PassValidation).toEqual(true);
    expect((result as unknown as PassValidation).content).toEqual('value');
  });

  it('should throw validation error when content is incorrect', async () => {
    let errorThrown = false;
    try {
      await service.validateContent({}, FailValidation as unknown as DtoClass);
    } catch {
      errorThrown = true;
    }

    expect(errorThrown).toEqual(true);
  });

  it('should throw unauthorized exception when date has expired', async () => {
    mockdate.set('2021-01-01 00:00:00');
    const request: Request = {
      headers: { accept: AcceptApplicationJson },
      body: { test: 'test' },
    } as any;

    const dto = Object.assign(new RefreshTokenDto(), {
      refresh_token: 'token',
      client_id: 'client',
      client_secret: 'secret',
    });
    jest
      .spyOn(clientRepo, 'findForIdAndSecret')
      .mockResolvedValue({ id: 'client', secret: 'secret' } as ClientModel);
    const validateContentSpy = jest
      .spyOn(service, 'validateContent')
      .mockReturnValue(Promise.resolve(dto));

    const token: RefreshTokenModel = {
      id: 'refresh-token-id',
      expires_at: moment().subtract(1, 'day'),
    } as any;

    const findTokenSpy = jest
      .spyOn(authService, 'findRefreshToken')
      .mockReturnValue(Promise.resolve(token));

    let errorThrown = false;

    try {
      await service.validate(request);
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
    expect(validateContentSpy).toHaveBeenCalledWith(
      request.body,
      expect.anything(),
    );

    expect(findTokenSpy).toHaveBeenCalledWith(dto.refresh_token);
  });

  it('should throw unprocessable error when client is not found', async () => {
    const request: Request = {
      headers: { accept: AcceptApplicationJson },
      body: { test: 'test' },
    } as any;

    const client: ClientModel = { id: 'client', secret: 'secret' } as any;

    const dto = Object.assign(new RefreshTokenDto(), {
      refresh_token: 'token',
      client_id: client.id,
      client_secret: client.secret,
    });

    const validateContentSpy = jest
      .spyOn(service, 'validateContent')
      .mockReturnValue(Promise.resolve(dto));

    const findClientSpy = jest
      .spyOn(clientRepo, 'findForIdAndSecret')
      .mockReturnValue(Promise.resolve(null));

    let errorThrown = false;

    try {
      await service.validate(request);
    } catch (err) {
      if (err instanceof UnprocessableEntityException) {
        errorThrown = true;
      }
    }

    expect(errorThrown).toEqual(true);
    expect(validateContentSpy).toHaveBeenCalledWith(
      request.body,
      expect.anything(),
    );
    expect(findClientSpy).toHaveBeenCalledWith(
      dto.client_id,
      dto.client_secret,
    );
  });

  it('should let a PKCE client refresh its own token without a secret', async () => {
    const request = {
      headers: { accept: AcceptApplicationJson },
      body: {},
    } as unknown as Request;
    jest.spyOn(service, 'validateContent').mockResolvedValue(
      Object.assign(new RefreshTokenDto(), {
        refresh_token: 'token',
        client_id: 'pkce-client',
      }),
    );
    const findActiveSpy = jest
      .spyOn(clientRepo, 'findActive')
      .mockResolvedValue({
        id: 'pkce-client',
        grant_type: GrantTypes.PKCE,
        secret: null,
      } as ClientModel);
    const findSecretSpy = jest.spyOn(clientRepo, 'findForIdAndSecret');
    const token = {
      id: 'refresh-token-id',
      $get: () => Promise.resolve({ client_id: 'pkce-client' }),
    } as unknown as RefreshTokenModel;
    jest.spyOn(authService, 'findRefreshToken').mockResolvedValue(token);

    expect(await service.validate(request)).toEqual(token);
    expect(findActiveSpy).toHaveBeenCalledWith('pkce-client');
    expect(findSecretSpy).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a client with a secret that sends none',
      { grant_type: GrantTypes.ImplicitPassword, secret: 'secret' },
    ],
    ['a revoked or unknown client', null],
  ])('should reject %s', async (_, client) => {
    const request = {
      headers: { accept: AcceptApplicationJson },
      body: {},
    } as unknown as Request;
    jest.spyOn(service, 'validateContent').mockResolvedValue(
      Object.assign(new RefreshTokenDto(), {
        refresh_token: 'token',
        client_id: 'client',
      }),
    );
    jest
      .spyOn(clientRepo, 'findActive')
      .mockResolvedValue(client as ClientModel | null);

    await expect(service.validate(request)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('should reject a refresh token issued to another client', async () => {
    const request = {
      headers: { accept: AcceptApplicationJson },
      body: {},
    } as unknown as Request;
    jest.spyOn(service, 'validateContent').mockResolvedValue(
      Object.assign(new RefreshTokenDto(), {
        refresh_token: 'token',
        client_id: 'client',
        client_secret: 'secret',
      }),
    );
    jest
      .spyOn(clientRepo, 'findForIdAndSecret')
      .mockResolvedValue({ id: 'client', secret: 'secret' } as ClientModel);
    jest.spyOn(authService, 'findRefreshToken').mockResolvedValue({
      id: 'refresh-token-id',
      $get: () => Promise.resolve({ client_id: 'another-client' }),
    } as unknown as RefreshTokenModel);

    await expect(service.validate(request)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
