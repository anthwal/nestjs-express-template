import { Test, TestingModule } from '@nestjs/testing';
import { AccessTokenService } from './access-token.service';
import { AuthService } from '../../services/auth/auth.service';
import { ClientRepoService } from '../../services/oauth/client-repo/client-repo.service';
// @nest12-rollback: import { Request } from 'express';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { NotFoundException } from '@nestjs/common';
import { IsNotEmpty } from 'class-validator';
import { AccessTokenDto } from '../../dtos/access-token.dto';

class FailureClass {
  @IsNotEmpty()
  public name?: string;

  constructor(public content: any) {}
}

describe('AccessTokenService', () => {
  let service: AccessTokenService;

  const authService = {
    validateForPassword: (value: unknown) => value,
  } as unknown as AuthService;
  const clientRepo = {
    findForIdAndSecret: (value: unknown) => value,
  } as unknown as ClientRepoService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccessTokenService,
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

    service = module.get<AccessTokenService>(AccessTokenService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should throw not found exception when accept header is incorrect', async () => {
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

  it('should throw error when validation fails', async () => {
    let errorThrown = false;
    try {
      await service.validateContent(
        {},
        FailureClass as unknown as new (content: unknown) => AccessTokenDto,
      );
    } catch {
      errorThrown = true;
    }

    expect(errorThrown).toEqual(true);
  });
});
