import 'express-session';

/**
 * Application data stored in the session.
 * Replaces the old global `namespace session` block from src/express.d.ts, which
 * never applied: express-session's SessionData lives in the 'express-session' module.
 */
declare module 'express-session' {
  interface SessionData {
    /** Last full-page GET url, set by SessionMapPreviousUrlInterceptor */
    _previous?: {
      url: string | null;
    };
    /** Session login (AuthService.mapSessionWithUser), read by WebGuard */
    auth?: {
      isAuth: boolean;
      userId: string | null;
    };
    /** Flash messages by key, managed by FlashService (same field connect-flash used) */
    flash?: Record<string, string[]>;
    /** Login flow state between the email and password steps (AuthorizationController) */
    passwordContent?: {
      /** Encrypted grant details (HashEncryptService) */
      token: string;
      email: string;
      passwordId: string;
    };
  }
}
