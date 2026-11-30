import { AppendFormActionHeaderInterceptor } from './append-form-action-header.interceptor';
import { Test, TestingModule } from '@nestjs/testing';
import { HashEncryptService } from '../../services/hash-encrypt/hash-encrypt.service';
import { ConfigService } from '@nestjs/config';
import { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';

describe('AppendFormActionHeaderInterceptor', () => {
  let interceptor: AppendFormActionHeaderInterceptor;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [],
      providers: [
        AppendFormActionHeaderInterceptor,
        HashEncryptService,
        {
          provide: ConfigService,
          useValue: {},
        },
      ],
    }).compile();

    interceptor = await module.resolve(AppendFormActionHeaderInterceptor);
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it.each([
    [
      'the origin of an https redirect',
      'https://app.example.com/oauth/callback?x=1',
      "default-src 'self';form-action 'self' https://app.example.com;frame-ancestors 'self'",
    ],
    [
      'the scheme of a native app redirect',
      'com.example.app:/oauth2redirect',
      "default-src 'self';form-action 'self' com.example.app:;frame-ancestors 'self'",
    ],
    [
      'only the origin when the url holds a CSP directive',
      'http://localhost:4200/cb;report-uri https://attacker.example',
      "default-src 'self';form-action 'self' http://localhost:4200;frame-ancestors 'self'",
    ],
  ])('should allow %s in form-action', async (_, redirectUrl, expected) => {
    const headers: Record<string, string> = {
      'content-security-policy':
        "default-src 'self';form-action 'self';frame-ancestors 'self'",
    };
    const response = {
      getHeader: (name: string) => headers[name],
      setHeader: (name: string, value: string) => (headers[name] = value),
    };
    const request = { session: { passwordContent: { token: 'encrypted' } } };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ExecutionContext;
    jest
      .spyOn(interceptor['hashEncrypt'], 'decrypt')
      .mockResolvedValue(JSON.stringify({ redirect_url: redirectUrl }));

    await lastValueFrom(
      interceptor.intercept(context, { handle: () => of('page') }),
    );

    expect(headers['content-security-policy']).toEqual(expected);
  });
});
