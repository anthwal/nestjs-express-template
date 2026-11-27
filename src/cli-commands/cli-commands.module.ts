import { Module } from '@nestjs/common';
// @nest12-rollback: nestjs-command (no Nest 12 support) replaced by nest-commander; the *.service.ts commands by *.command.ts.
// import { CommandModule } from 'nestjs-command';
// import { RouteListService } from './commands/route-list/route-list.service';
// import { MakeMigrationService } from './commands/make-migration/make-migration.service';
// import { RunMigrationService } from './commands/run-migration/run-migration.service';
// import { RollbackMigrationService } from './commands/rollback-migration/rollback-migration.service';
// import { RefreshMigrationService } from './commands/refresh-migration/refresh-migration.service';
// @nest12-rollback: database:create / database:drop retired (database provisioning is an infrastructure concern).
// import { DropDatabaseService } from './commands/drop-database/drop-database.service';
// import { CreateDatabaseService } from './commands/create-database/create-database.service';
// import { GenerateOauthKeysService } from './commands/oauth/generate-private-keys/generate-oauth-keys.service';
// import { GenerateClientService } from './commands/oauth/generate-client/generate-client.service';
// import { SeederService } from './commands/seeder/seeder.service';
import { CommandRunnerModule } from 'nest-commander';
import { DiscoveryModule } from '@nestjs/core';
import { AuthModule } from '../auth/auth.module';
import { CommonModule } from '../common/common.module';
import { CommandConnectionService } from './services/command-connection/command-connection.service';
import { MakeMigrationCommand } from './commands/make-migration/make-migration.command';
import { RunMigrationCommand } from './commands/run-migration/run-migration.command';
import { RollbackMigrationCommand } from './commands/rollback-migration/rollback-migration.command';
import { RefreshMigrationCommand } from './commands/refresh-migration/refresh-migration.command';
import { StatusMigrationCommand } from './commands/status-migration/status-migration.command';
import { RouteListCommand } from './commands/route-list/route-list.command';
import { SeederCommand } from './commands/seeder/seeder.command';
import { GenerateClientCommand } from './commands/oauth/generate-client/generate-client.command';
import { GenerateOauthKeysCommand } from './commands/oauth/generate-private-keys/generate-oauth-keys.command';

@Module({
  // @nest12-rollback: imports: [CommandModule, AuthModule, CommonModule],
  imports: [
    CommandRunnerModule.forModule(undefined, {
      // The default handler only prints err.toString() and lets the process exit with 0;
      // a failed command must be visible to scripts and CI through a non-zero exit code.
      serviceErrorHandler: (error: Error) => {
        process.stderr.write(`${error.stack ?? String(error)}\n`);
        process.exitCode = 1;
      },
    }),
    DiscoveryModule,
    AuthModule,
    CommonModule,
  ],
  providers: [
    // @nest12-rollback: nestjs-command services, see the imports above.
    // RouteListService,
    // MakeMigrationService,
    // RunMigrationService,
    // RollbackMigrationService,
    // RefreshMigrationService,
    // DropDatabaseService,
    // CreateDatabaseService,
    // GenerateOauthKeysService,
    // GenerateClientService,
    // SeederService,
    CommandConnectionService,
    MakeMigrationCommand,
    RunMigrationCommand,
    RollbackMigrationCommand,
    RefreshMigrationCommand,
    StatusMigrationCommand,
    RouteListCommand,
    SeederCommand,
    GenerateClientCommand,
    GenerateOauthKeysCommand,
  ],
})
export class CliCommandsModule {}
