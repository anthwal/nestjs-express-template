import { ConfigService } from '@nestjs/config';
import Twig from 'twig';
import { InvalidAuthCredentialsFilter } from './invalid-auth-credentials.filter';

describe('InvalidAuthCredentialsFilter', () => {
  it('should be defined', () => {
    expect(
      new InvalidAuthCredentialsFilter(
        {} as unknown as typeof Twig,
        {} as unknown as ConfigService,
      ),
    ).toBeDefined();
  });
});
