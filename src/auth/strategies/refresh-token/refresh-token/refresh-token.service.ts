import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
  ValidationError,
} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
// @nest12-rollback: import { Request } from 'express';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { RefreshTokenModel } from '../../../../databases/models/oauth/refresh-token.model';
import { RefreshTokenDto } from '../../../dtos/refresh-token.dto';
import { validateOrReject } from 'class-validator';
import { AuthService } from '../../../services/auth/auth.service';
import moment from 'moment';
import { ClientRepoService } from '../../../services/oauth/client-repo/client-repo.service';
import { plainToInstance } from 'class-transformer';
import { ClientModel } from '../../../../databases/models/oauth/client.model';
import { GrantTypes } from '../../../grant-types/grant-type-implementation';

@Injectable()
export class RefreshTokenService extends PassportStrategy(
  Strategy,
  'refreshToken',
) {
  constructor(
    private readonly authService: AuthService,
    private readonly clientRepo: ClientRepoService,
  ) {
    super();
  }

  public async validate(request: Request): Promise<RefreshTokenModel> {
    // aborting with 404 as accept content is not correct
    if (!request.headers.accept?.toLowerCase().includes('application/json')) {
      throw new NotFoundException();
    }

    const payload = await this.validateContent(
      request.body as Record<string, unknown>,
      RefreshTokenDto,
    );

    // @nest12-rollback: const client = await this.clientRepo.findForIdAndSecret(payload.client_id, payload.client_secret);
    const client = await this.authenticateClient(payload);
    if (!client) {
      const errors: ValidationError[] = [
        {
          property: 'credentials',
          constraints: {
            credentials: 'Client credentials are invalid',
          },
          children: [],
        },
      ];
      throw new UnprocessableEntityException(errors);
    }

    const refreshToken = await this.authService.findRefreshToken(
      payload.refresh_token,
    );

    if (!refreshToken) {
      throw new UnauthorizedException();
    }

    if (
      !!refreshToken.expires_at &&
      moment().isAfter(moment(refreshToken.expires_at))
    ) {
      throw new UnauthorizedException();
    }

    // RFC 6749 §6: the refresh token must have been issued to the client refreshing it
    const accessToken = await refreshToken.$get('accessToken');
    if (accessToken?.client_id !== client.id) {
      throw new UnauthorizedException();
    }

    return refreshToken;
  }

  /**
   * The client making the request, if it is active and authenticated: clients with a secret send it,
   * PKCE clients (public: RFC 6749 §2.1) have none and send only their id (RFC 6749 §6)
   * @param payload
   * @protected
   */
  protected authenticateClient(
    payload: RefreshTokenDto,
  ): Promise<ClientModel | null> {
    if (payload.client_secret) {
      return this.clientRepo.findForIdAndSecret(
        payload.client_id,
        payload.client_secret,
      );
    }

    return this.clientRepo
      .findActive(payload.client_id)
      .then((client) =>
        client?.grant_type === GrantTypes.PKCE && !client.secret
          ? client
          : null,
      );
  }

  /**
   * Validate the body content
   * @param body
   * @param dtoInstance
   */
  public async validateContent(
    body: { [key: string]: any },
    dtoInstance: { new (content: any): RefreshTokenDto },
  ): Promise<RefreshTokenDto> {
    const payload = plainToInstance(dtoInstance, body, {
      exposeDefaultValues: true,
      exposeUnsetFields: true,
    });
    try {
      await validateOrReject(payload);
    } catch (err) {
      throw new UnprocessableEntityException(err);
    }

    return payload;
  }
}
