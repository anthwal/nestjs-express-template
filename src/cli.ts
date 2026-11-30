// First: OpenTelemetry must patch http and pg before anything loads them (off without an OTLP endpoint)
import './instrumentation';
import { NestFactory } from '@nestjs/core';
// @nest12-rollback: import { CommandService } from 'nestjs-command';
import { CommandFactory } from 'nest-commander';
import { CLS_ID, ClsService } from 'nestjs-cls';
import { AppModule } from './app.module';
import { LoggingService } from './services/logging/logging.service';
import * as process from 'process';
import { randomUUIDv7 } from 'node:crypto';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';

void (async () => {
  // @nest12-rollback: const app = await NestFactory.create(AppModule);
  // Without an explicit adapter NestFactory.create() falls back to Express.
  // bufferLogs: startup lines wait for app.useLogger(LoggingService) below, so they follow LOG_FORMAT too
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter(),
    { bufferLogs: true },
  );
  app.useLogger(app.get<LoggingService>(LoggingService));
  await app.init();
  // @nest12-rollback: await app.get(CommandService).exec();
  // Runs the command found in process.argv against the already-initialised application,
  // inside one CLS context: every log line of this run carries the same executionType/executionId.
  const cls = app.get(ClsService);
  await cls.run(async () => {
    // @nest12-rollback: cls.set(CLS_ID, crypto.randomUUID());
    cls.set(CLS_ID, randomUUIDv7());
    cls.set('type', 'COMMAND');
    await CommandFactory.runApplication(app);
  });
  await app.close();
  // @nest12-rollback: process.exit(0);
  // Exit code 1 when the command failed (set by the serviceErrorHandler in CliCommandsModule).
  process.exit(process.exitCode ?? 0);
})();
