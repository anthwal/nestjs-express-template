/* oxlint-disable unicorn/no-empty-file -- commented out for rollback (NestJS 12 migration) */
// @nest12-rollback: nestjs-command services replaced by the nest-commander *.command.ts next to this file. Uncomment this file to roll back.
// import { Injectable, Logger } from '@nestjs/common';
// import { Command } from 'nestjs-command';
// import { ConnectionNames } from '../../../databases/connection-names';
// import { DatabaseConnectionConfig } from '../../../environment/environment-types.interface';
// import { SequelizeStorage, Umzug } from 'umzug';
// import { ConfigService } from '@nestjs/config';
// import { InjectConnection } from '@nestjs/sequelize';
// import { Sequelize } from 'sequelize';
//
// @Injectable()
// export class RunMigrationService {
//   constructor(
//     private logger: Logger,
//     private config: ConfigService,
//     @InjectConnection() private connection: Sequelize,
//   ) {}
//
//   @Command({
//     command: 'migration:run',
//     describe: 'Runs all pending migrations',
//   })
//   public async runMigration(
//     connectionName: ConnectionNames = ConnectionNames.DefaultConnection,
//   ) {
//     const connectionConfig =
//       this.config.getOrThrow<Record<ConnectionNames, DatabaseConnectionConfig>>(
//         'databases',
//       )[connectionName];
//
//     const umzug = new Umzug({
//       migrations: {
//         glob: `${connectionConfig.migrationDirectory}/*.ts`,
//         resolve: ({ name, path, context }) => {
//           // const migration = (require as any)(path);
//           return {
//             name,
//             up: async () =>
//               import(path as string).then((migration) =>
//                 migration.default.up(context, this.connection.Sequelize),
//               ),
//             down: async () =>
//               import(path as string).then((migration) =>
//                 migration.default.down(context, this.connection.Sequelize),
//               ),
//           };
//         },
//       },
//       context: this.connection.getQueryInterface(),
//       storage: new SequelizeStorage({ sequelize: this.connection }),
//       logger: this.logger as any,
//     });
//     return umzug.up();
//   }
// }
