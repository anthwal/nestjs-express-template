import { Logger } from '@nestjs/common';
import { repl } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  await repl(AppModule);
}
bootstrap().catch((err: unknown) => {
  // @nest12-rollback: console.error(err);
  new Logger(bootstrap.name).error(err);
});
