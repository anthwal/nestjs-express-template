import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AllowedRedirectUrlValidator } from './allowed-redirect-url.validator';

describe('AllowedRedirectUrlValidator', () => {
  const create = async (origins: string[], redirectSchemes: string[] = []) => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AllowedRedirectUrlValidator,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) =>
              key === 'cors' ? { origins } : { redirectSchemes },
          },
        },
      ],
    }).compile();
    return module.get<AllowedRedirectUrlValidator>(AllowedRedirectUrlValidator);
  };

  it('should allow urls on an allowed origin, any path and query', async () => {
    const validator = await create([
      'http://localhost:4200',
      'https://app.example.com',
    ]);

    expect(validator.validate('http://localhost:4200/callback')).toBe(true);
    expect(
      validator.validate('https://app.example.com/oauth/callback?x=1'),
    ).toBe(true);
  });

  it.each([
    ['another host', 'https://attacker.example/callback'],
    ['a look-alike subdomain', 'http://localhost:4200.attacker.example/cb'],
    [
      'credentials before another host',
      'http://localhost:4200@attacker.example/',
    ],
    ['another port', 'http://localhost:4201/callback'],
    ['another scheme', 'https://localhost:4200/callback'],
    ['a fragment', 'http://localhost:4200/callback#code'],
    ['a non-http scheme', 'javascript:alert(1)'],
    ['a relative url', '/callback'],
    ['not a url', 'notaurl'],
  ])('should reject %s', async (_, url) => {
    const validator = await create(['http://localhost:4200']);

    expect(validator.validate(url)).toBe(false);
  });

  it('should allow native app redirects on a configured private-use scheme', async () => {
    const validator = await create([], ['com.example.app']);

    expect(validator.validate('com.example.app:/oauth2redirect')).toBe(true);
    expect(validator.validate('com.example.app://callback')).toBe(true);
  });

  it.each([
    ['a scheme that is not configured', 'com.other.app:/oauth2redirect'],
    ['a fragment', 'com.example.app:/oauth2redirect#code'],
    ['a dangerous scheme', 'javascript:alert(1)'],
  ])('should reject a native app redirect with %s', async (_, url) => {
    const validator = await create([], ['com.example.app']);

    expect(validator.validate(url)).toBe(false);
  });

  it('should fail closed: "*" and empty entries allow nothing', async () => {
    const validator = await create(['*', '']);

    expect(validator.validate('http://localhost:4200/callback')).toBe(false);
  });

  it('should ignore spaces around configured origins', async () => {
    const validator = await create([' http://localhost:4200 ']);

    expect(validator.validate('http://localhost:4200/callback')).toBe(true);
  });

  it('should leave a missing value to @IsNotEmpty', async () => {
    const validator = await create(['http://localhost:4200']);

    expect(validator.validate(undefined)).toBe(true);
    expect(validator.validate('')).toBe(true);
  });

  it('should return its validation message', async () => {
    const validator = await create([]);

    expect(validator.defaultMessage()).toEqual(
      'The redirect url is not allowed',
    );
  });
});
