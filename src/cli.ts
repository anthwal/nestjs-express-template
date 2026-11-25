import { NestFactory } from '@nestjs/core';
import { CommandService } from 'nestjs-command';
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
  await app.get(CommandService).exec();
  await app.close();
  process.exit(0);
})();
