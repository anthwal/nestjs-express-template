import { AuthorizationRedirector } from './authorization.redirector';
import { AuthService } from '../../services/auth/auth.service';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { AuthorizationChallengeModel } from '../../../databases/models/oauth/authorization-challenge.model';

describe('AuthorizationRedirector', () => {
  it('should be defined', () => {
    expect(new AuthorizationRedirector({} as AuthService)).toBeDefined();
  });

  it("should send the code and the client's state back to the redirect url", () => {
    const redirector = new AuthorizationRedirector({} as AuthService);
    const request = {
      body: {
        token: {
          redirect_url: 'com.example.app:/oauth2redirect',
          state: 'client-state-123',
        },
      },
      query: {},
    } as unknown as Request;

    expect(
      redirector.generateUrl(request, {
        id: '9b2f8a4e-3c1d-4e5f-8a6b-7c8d9e0f1a2b',
      } as AuthorizationChallengeModel),
    ).toEqual(
      'com.example.app:/oauth2redirect?code=9b2f8a4e-3c1d-4e5f-8a6b-7c8d9e0f1a2b&state=client-state-123',
    );
  });

  it('should keep the query of the redirect url and leave out state when the client sent none', () => {
    const redirector = new AuthorizationRedirector({} as AuthService);
    const request = {
      body: { token: { redirect_url: 'http://localhost:4200/callback?app=1' } },
      query: {},
    } as unknown as Request;

    expect(
      redirector.generateUrl(request, {
        id: '9b2f8a4e-3c1d-4e5f-8a6b-7c8d9e0f1a2b',
      } as AuthorizationChallengeModel),
    ).toEqual(
      'http://localhost:4200/callback?app=1&code=9b2f8a4e-3c1d-4e5f-8a6b-7c8d9e0f1a2b',
    );
  });
});
