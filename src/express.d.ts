/* oxlint-disable unicorn/no-empty-file -- commented out for rollback (NestJS 12 migration) */
// @nest12-rollback: request typing moved to src/platform-node.d.ts (NodeRequest augmentation),
// session typing moved to src/express-session.d.ts (SessionData module augmentation).
// Notes: the UserModel import path below was broken ('../' instead of './'), which skipLibCheck hid;
// the global `namespace session` block never applied, express-session's SessionData is module-scoped.
// import { UserModel } from '../databases/models/user.model';
// import { Transaction } from 'sequelize';
//
// declare global {
//   namespace Express {
//     interface Request {
//       user?: UserModel | null;
//       scopeTransaction?: Transaction;
//     }
//   }
//
//   namespace session {
//     interface SessionData {
//       _previous?: {
//         url: string | null;
//       };
//     }
//   }
// }
