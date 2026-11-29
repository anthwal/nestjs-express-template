import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RefreshTokenDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  public refresh_token: string;

  @ApiProperty()
  @IsNotEmpty()
  // @nest12-rollback: @IsUUID()
  @IsUUID(7)
  public client_id: string;

  // @nest12-rollback: @ApiProperty() @IsNotEmpty() @IsString() public client_secret: string;
  // (PKCE clients have no secret, so they could not refresh)
  @ApiPropertyOptional({
    description: 'Required for clients with a secret; PKCE clients send none',
  })
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  public client_secret?: string;
}
