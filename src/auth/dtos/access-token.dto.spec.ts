import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AccessTokenDto } from './access-token.dto';
import { GrantTypes } from '../grant-types/grant-type-implementation';

describe('AccessTokenDto', () => {
  it('should accept a UUIDv7 client_id and a UUIDv4 code', async () => {
    const dto = plainToInstance(AccessTokenDto, {
      grant_type: GrantTypes.AuthorizationCode,
      client_id: '0193b6f0-0000-7000-8000-000000000001',
      code: '9b2f8a4e-3c1d-4e5f-8a6b-7c8d9e0f1a2b',
    });

    const invalid = (await validate(dto)).map((error) => error.property);

    expect(invalid).not.toContain('client_id');
    expect(invalid).not.toContain('code');
  });

  it('should reject a client_id that is not a UUIDv7', async () => {
    const dto = plainToInstance(AccessTokenDto, {
      grant_type: GrantTypes.ImplicitPassword,
      client_id: '9b2f8a4e-3c1d-4e5f-8a6b-7c8d9e0f1a2b',
    });

    const errors = await validate(dto);

    expect(
      errors.find((error) => error.property === 'client_id')?.constraints,
    ).toHaveProperty('isUuid');
  });

  it('should reject a code that is not a UUIDv4', async () => {
    const dto = plainToInstance(AccessTokenDto, {
      grant_type: GrantTypes.AuthorizationCode,
      client_id: '0193b6f0-0000-7000-8000-000000000001',
      code: '0193b6f0-0000-7000-8000-000000000002',
    });

    const errors = await validate(dto);

    expect(
      errors.find((error) => error.property === 'code')?.constraints,
    ).toHaveProperty('isUuid');
  });
});
