import { OauthConfig } from '../environment-types.interface';

export const oauthConfig = () => ({
  oauth: {
    redirectSchemes: (process.env.OAUTH_REDIRECT_SCHEMES ?? '')
      .split(',')
      .map((scheme) => scheme.trim().toLowerCase())
      // Reverse-domain names only (RFC 8252 §7.1), so schemes like javascript or data can never be allowed
      .filter((scheme) => /^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+$/.test(scheme)),
    authorizationCodeLifetime: 10 * 60 * 1000, // RFC 6749 §4.1.2: at most 10 minutes recommended
  } as OauthConfig,
});
