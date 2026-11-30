import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RefreshTokenDto } from './refresh-token.dto';

describe('RefreshTokenDto', () => {
  it('should accept a UUIDv7 client_id', async () => {
    const dto = plainToInstance(RefreshTokenDto, {
      refresh_token: 'token',
      client_id: '0193b6f0-0000-7000-8000-000000000001',
      client_secret: 'secret',
    });

    expect(await validate(dto)).toEqual([]);
  });

  it('should reject a client_id that is not a UUIDv7', async () => {
    const dto = plainToInstance(RefreshTokenDto, {
      refresh_token: 'token',
      client_id: '9b2f8a4e-3c1d-4e5f-8a6b-7c8d9e0f1a2b',
      client_secret: 'secret',
    });

    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toEqual(['client_id']);
    expect(errors[0].constraints).toHaveProperty('isUuid');
  });
});
