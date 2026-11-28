import { Injectable, Scope } from '@nestjs/common';
import { RedirectRouteExecutorInterface } from '../../../interfaces/redirect-route-executor.interface';
import { AuthorizationChallengeModel } from '../../../databases/models/oauth/authorization-challenge.model';
import { AuthService } from '../../services/auth/auth.service';
import type { AuthorizationDto } from '../../dtos/authorization.dto';
// @nest12-rollback: import { Request } from 'express';
import { NodeRequest as Request } from '@nestjs/platform-node';

@Injectable({ scope: Scope.TRANSIENT })
export class AuthorizationRedirector implements RedirectRouteExecutorInterface {
  constructor(public authService: AuthService) {}

  /**
   * Generates redirect url for redirection back to the main app
   * @param request
   * @param response
   */
  generateUrl(
    request: Request,
    response: AuthorizationChallengeModel,
  ): Promise<string> | string {
    // AuthorizationLoginStrategy replaced body.token with the decrypted grant details
    const { token } = request.body as { token: AuthorizationDto };
    const url = new URL(token.redirect_url);
    url.searchParams.append('code', response.id);
    url.searchParams.append('state', String(request.query.state ?? ''));

    return url.toString();
  }
}
