/// <reference types="express-session" />
// @nest12-rollback: /// <reference types="connect-flash" /> (replaced by FlashService)
import type { Transaction } from 'sequelize';
import type { UserModel } from './databases/models/user.model';

/**
 * Request fields added by middleware (express-session, passport)
 * and by the application itself, merged into the Node adapter's request class.
 */
declare module '@nestjs/platform-node' {
  // @nest12-rollback: interface NodeRequest extends Pick<Express.Request, 'session' | 'sessionID' | 'flash'> {
  interface NodeRequest extends Pick<Express.Request, 'session' | 'sessionID'> {
    user?: UserModel | null;
    scopeTransaction?: Transaction;
  }
}
