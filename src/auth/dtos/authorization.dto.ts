import {
  // @nest12-rollback: Allow,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNotIn,
  IsOptional,
  IsString,
  // @nest12-rollback: IsUrl,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import { GrantTypes } from '../grant-types/grant-type-implementation';
import { ClientIdExists } from '../validators/client-id-exists/client-id-exists.validator';
import { AllowedRedirectUrl } from '../validators/allowed-redirect-url/allowed-redirect-url.validator';

export class AuthorizationDto {
  @IsNotEmpty()
  @IsEnum(GrantTypes)
  @IsNotIn([GrantTypes.ImplicitPassword])
  public grant_type: GrantTypes;

  @IsNotEmpty()
  // @nest12-rollback: @IsUUID()
  @IsUUID(7)
  @ClientIdExists()
  public client_id: string;

  @ValidateIf((obj: AuthorizationDto) => obj?.grant_type === GrantTypes.PKCE)
  @IsNotEmpty()
  @IsString()
  public code_challenge: string | null = null;

  @ValidateIf((obj: AuthorizationDto) => obj?.grant_type === GrantTypes.PKCE)
  @IsNotEmpty()
  @IsString()
  @IsIn(['sha512', 'sha256'])
  public algorithm: 'sha512' | 'sha256' | null = null;

  @IsNotEmpty()
  // @nest12-rollback: @IsUrl({ require_tld: false }) (rejected the custom schemes of native apps)
  @AllowedRedirectUrl()
  public redirect_url: string;

  // @nest12-rollback: @Allow() public state?: any;
  @IsOptional()
  @IsString()
  public state?: string;
}
