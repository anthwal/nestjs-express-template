import { Test, TestingModule } from '@nestjs/testing';
import { SessionConfigService } from './session-config.service';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import {
  createServer,
  IncomingMessage,
  Server,
  ServerResponse,
} from 'node:http';
import { AddressInfo } from 'node:net';

describe('SessionConfigService', () => {
  let service: SessionConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionConfigService,
        Logger,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: () => ({
              driver: 'memory',
              name: 'test-session',
              secret: 'test-secret',
              resave: false,
              // Sets the cookie on every response, so each request shows which session it got
              saveUninitialized: true,
              secureCookie: false,
            }),
          },
        },
      ],
    }).compile();

    service = module.get<SessionConfigService>(SessionConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('session()', () => {
    let server: Server;
    let base: string;

    beforeEach(async () => {
      const middleware = await service.session();
      server = createServer(
        (request: IncomingMessage, response: ServerResponse) =>
          (middleware as unknown as (...args: unknown[]) => void)(
            Object.assign(request, { originalUrl: request.url }),
            response,
            () => response.end(),
          ),
      );
      await new Promise<void>((resolve) => server.listen(0, resolve));
      base = `http://localhost:${(server.address() as AddressInfo).port}`;
    });

    afterEach(() => new Promise((resolve) => server.close(resolve)));

    const cookieOf = async (path: string) => {
      const response = await fetch(`${base}${path}`);
      const cookie = response.headers.get('set-cookie') ?? '';
      return {
        name: cookie.split('=')[0],
        path: /Path=([^;]+)/.exec(cookie)?.[1],
      };
    };

    it.each([
      '/oauth/authorization?grant_type=pkce',
      '/oauth/authorization/password',
      '/oauth/authorization/login',
    ])('should give the OAuth login page %s its own session', async (path) => {
      expect(await cookieOf(path)).toEqual({
        name: 'test-session-oauth',
        path: '/oauth/authorization',
      });
    });

    it.each(['/', '/dashboard', '/oauth/token', '/oauth/authorizations'])(
      'should give %s the app session',
      async (path) => {
        expect(await cookieOf(path)).toEqual({
          name: 'test-session',
          path: '/',
        });
      },
    );
  });
});
