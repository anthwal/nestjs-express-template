/// <reference types="express-session" />
/// <reference types="connect-flash" />
import type { Transaction } from 'sequelize';
import type { UserModel } from './databases/models/user.model';

/**
 * Request fields added by middleware (express-session, connect-flash, passport)
 * and by the application itself, merged into the Node adapter's request class.
 */
declare module '@nestjs/platform-node' {
  interface NodeRequest extends Pick<
    Express.Request,
    'session' | 'sessionID' | 'flash'
  > {
    user?: UserModel | null;
    scopeTransaction?: Transaction;
  }
}
