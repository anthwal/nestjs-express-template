import { NestFactory } from '@nestjs/core';
// @nest12-rollback: import { CommandService } from 'nestjs-command';
import { CommandFactory } from 'nest-commander';
import { AppModule } from './app.module';
import { LoggingService } from './services/logging/logging.service';
import * as process from 'process';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';

void (async () => {
  // @nest12-rollback: const app = await NestFactory.create(AppModule);
  // Without an explicit adapter NestFactory.create() falls back to Express.
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter(),
  );
  app.useLogger(app.get<LoggingService>(LoggingService));
  await app.init();
  // @nest12-rollback: await app.get(CommandService).exec();
  // Runs the command found in process.argv against the already-initialised application.
  await CommandFactory.runApplication(app);
  await app.close();
  // @nest12-rollback: process.exit(0);
  // Exit code 1 when the command failed (set by the serviceErrorHandler in CliCommandsModule).
  process.exit(process.exitCode ?? 0);
})();
