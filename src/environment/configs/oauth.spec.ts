import { oauthConfig } from './oauth';

describe('oauthConfig', () => {
  afterEach(() => delete process.env.OAUTH_REDIRECT_SCHEMES);

  it('should read reverse-domain schemes, trimmed and lowercased', () => {
    process.env.OAUTH_REDIRECT_SCHEMES = ' com.example.app , Com.Example.Admin';

    expect(oauthConfig().oauth.redirectSchemes).toEqual([
      'com.example.app',
      'com.example.admin',
    ]);
  });

  it('should leave out schemes that are not reverse-domain names, so they can never be allowed', () => {
    process.env.OAUTH_REDIRECT_SCHEMES =
      'javascript,data,http,https,myapp,,com.example.app';

    expect(oauthConfig().oauth.redirectSchemes).toEqual(['com.example.app']);
  });

  it('should allow no schemes when unset', () => {
    expect(oauthConfig().oauth.redirectSchemes).toEqual([]);
  });
});
