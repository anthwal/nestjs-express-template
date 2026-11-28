import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { ValidatorDecorator } from '../../../helpers/base-validator/base-validator';
import {
  CorsConfig,
  OauthConfig,
} from '../../../environment/environment-types.interface';

/**
 * OAuth redirect urls must go to a known client, so authorization codes are not sent elsewhere:
 * - http(s) urls: on one of ALLOWED_ORIGINS (exact scheme, host and port); `*` and empty entries never match
 * - native apps: a private-use scheme listed in OAUTH_REDIRECT_SCHEMES (RFC 8252 §7.1)
 * Registering exact redirect uris per client (oauth_clients) would be stricter (RFC 6749 §3.1.2.2).
 */
@ValidatorConstraint({ name: 'AllowedRedirectUrl' })
@Injectable()
export class AllowedRedirectUrlValidator implements ValidatorConstraintInterface {
  constructor(protected configService: ConfigService) {}

  public validate(value: unknown): boolean {
    if (!value) {
      return true;
    }
    if (typeof value !== 'string') {
      return false;
    }

    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return false;
    }

    // RFC 6749 §3.1.2: a redirect uri must not have a fragment
    if (url.hash) {
      return false;
    }

    if (['http:', 'https:'].includes(url.protocol)) {
      return this.allowedOrigins().includes(url.origin);
    }

    return this.configService
      .getOrThrow<OauthConfig>('oauth')
      .redirectSchemes.includes(url.protocol.slice(0, -1));
  }

  public defaultMessage(): string {
    return 'The redirect url is not allowed';
  }

  /**
   * ALLOWED_ORIGINS as origins; entries that are not urls (`*`, empty) are left out
   * @protected
   */
  protected allowedOrigins(): string[] {
    return this.configService
      .getOrThrow<CorsConfig>('cors')
      .origins.flatMap((origin) => {
        try {
          return [new URL(origin.trim()).origin];
        } catch {
          return [];
        }
      });
  }
}

export const AllowedRedirectUrl = ValidatorDecorator(
  AllowedRedirectUrlValidator,
);
