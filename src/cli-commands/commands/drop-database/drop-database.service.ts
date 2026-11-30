/* oxlint-disable unicorn/no-empty-file -- commented out for rollback (NestJS 12 migration) */
// @nest12-rollback: database:create / database:drop retired, database provisioning is an infrastructure concern (and both failed on Postgres). Uncomment this file to roll back.
// import { Injectable } from '@nestjs/common';
// import { Command } from 'nestjs-command';
// import { InjectConnection } from '@nestjs/sequelize';
// import { Sequelize } from 'sequelize';
//
// @Injectable()
// export class DropDatabaseService {
//   constructor(@InjectConnection() private connection: Sequelize) {}
//
//   @Command({
//     command: 'database:drop',
//     describe: 'Drop database',
//   })
//   public async dropDatabase() {
//     return this.connection
//       .getQueryInterface()
//       .dropDatabase(this.connection.config.database);
//   }
// }
