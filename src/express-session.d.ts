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
    /** Flash messages by key, managed by FlashService (same field connect-flash used) */
    flash?: Record<string, string[]>;
  }
}
