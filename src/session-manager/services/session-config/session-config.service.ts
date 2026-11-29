import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import session from 'express-session';
// @nest12-rollback: import { RequestHandler } from 'express';
import { SessionConfig } from '../../../environment/environment-types.interface';
import { MemoryStore, Store } from 'express-session';
import { FileStore } from '../../session-stores/file-store/file-store';
import { join } from 'node:path';
import { cwd } from 'node:process';

@Injectable()
export class SessionConfigService {
  constructor(
    private configService: ConfigService,
    protected logger: Logger,
  ) {}

  /**
   * The OAuth login pages, which get their own session (see session())
   */
  public static readonly OAUTH_LOGIN_PATH = '/oauth/authorization';

  /**
   * Session middleware. The OAuth login pages get their own session (cookie `<SESSION_NAME>-oauth`,
   * path /oauth/authorization); everything else shares the app session (cookie SESSION_NAME, path /).
   * The OAuth login runs on the same host as the admin panel, often in the same browser, so a shared
   * session let an app user's login replace or log out the admin.
   */
  // @nest12-rollback: public async session(): Promise<RequestHandler> {
  public async session(): Promise<ReturnType<typeof session>> {
    const sessionConfig =
      this.configService.getOrThrow<SessionConfig>('session');

    // @nest12-rollback: one session (one store) for every path:
    // return session({ store: sessionStore, name: sessionConfig.name, ...same options });
    // Each session needs its own store: express-session attaches its cookie options to the store it is
    // given (store.generate), so a shared store would give both sessions the cookie of the last one.
    const appSession = session(
      this.options(
        sessionConfig,
        await this.store(sessionConfig, join(cwd(), 'storage', 'session')),
        sessionConfig.name,
        '/',
      ),
    );
    const oauthSession = session(
      this.options(
        sessionConfig,
        await this.store(
          sessionConfig,
          join(cwd(), 'storage', 'session', 'oauth'),
        ),
        `${sessionConfig.name}-oauth`,
        SessionConfigService.OAUTH_LOGIN_PATH,
      ),
    );

    return ((request, response, next) =>
      (this.isOauthLogin(request.originalUrl ?? request.url ?? '/')
        ? oauthSession
        : appSession)(request, response, next)) as ReturnType<typeof session>;
  }

  /**
   * A new store of the configured driver
   * @param sessionConfig
   * @param path directory of the file driver
   * @protected
   */
  protected async store(
    sessionConfig: SessionConfig,
    path: string,
  ): Promise<Store> {
    switch (sessionConfig.driver) {
      case 'file':
        return new FileStore(session, {
          path,
          logFn: (...args) =>
            args.forEach((arg) => this.logger.debug(arg, 'session-file-store')),
        }).store();
      case 'memory':
      default:
        return new MemoryStore();
    }
  }

  /**
   * Options of one session middleware
   * @param sessionConfig
   * @param store
   * @param name cookie name
   * @param path cookie path
   * @protected
   */
  protected options(
    sessionConfig: SessionConfig,
    store: Store,
    name: string,
    path: string,
  ): session.SessionOptions {
    return {
      store,
      secret: sessionConfig.secret || '',
      name,
      resave: sessionConfig.resave,
      cookie: {
        path,
        secure: sessionConfig.secureCookie,
        maxAge: 2 * 60 * 60 * 1000,
      },
      saveUninitialized: sessionConfig.saveUninitialized,
    };
  }

  /**
   * Whether the url is one of the OAuth login pages (the path itself or below it)
   * @param url
   * @protected
   */
  protected isOauthLogin(url: string): boolean {
    const { pathname } = new URL(url, 'http://localhost');
    return (
      pathname === SessionConfigService.OAUTH_LOGIN_PATH ||
      pathname.startsWith(`${SessionConfigService.OAUTH_LOGIN_PATH}/`)
    );
  }
}
