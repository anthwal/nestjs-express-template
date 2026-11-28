import { AuthorizationRedirector } from './authorization.redirector';
import { AuthService } from '../../services/auth/auth.service';

describe('AuthorizationRedirector', () => {
  it('should be defined', () => {
    expect(new AuthorizationRedirector({} as AuthService)).toBeDefined();
  });
});
