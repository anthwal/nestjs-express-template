import { IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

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

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  public client_secret: string;
}
