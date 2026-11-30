import {
  ClassSerializerInterceptor,
  Logger,
  MiddlewareConsumer,
  Module,
  NestModule,
} from '@nestjs/common';
import { randomUUIDv7 } from 'node:crypto';
import { AppController } from './app.controller';
import { RequestCorrelation } from './helpers/utils/request-correlation/request-correlation';
import { AppService } from './app.service';
import { EnvironmentModule } from './environment/environment.module';
import { DatabasesModule } from './databases/databases.module';
import { HealthModule } from './health/health.module';
import { NotFoundConverterInterceptor } from './helpers/interceptors/not-found-converter/not-found-converter.interceptor';
import { DocumentationHelperModule } from './documentation-helper/documentation-helper.module';
import { CommonModule } from './common/common.module';
import { TransactionManagerModule } from './transaction-manager/transaction-manager.module';
import { CliCommandsModule } from './cli-commands/cli-commands.module';
import { MailModule } from './mail/mail.module';
import { ViewEngineModule } from './view-engine/view-engine.module';
import { SessionManagerModule } from './session-manager/session-manager.module';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { PassportModule } from '@nestjs/passport';
import { MethodChangeMiddleware } from './helpers/middlewares/method-change/method-change.middleware';
import { ModelBootstrapModule } from './databases/model-bootstrap/model-bootstrap.module';
import { FileManagementModule } from './file-management/file-management.module';
// @nest12-rollback: import { PaginateOverwriteModule } from './paginate-overwrite/paginate-overwrite.module';
import { UrlManagementModule } from './url-management/url-management.module';
import { ClsModule } from 'nestjs-cls';
// @nest12-rollback: import { Request, Response } from 'express';
import {
  NodeRequest as Request,
  NodeResponse as Response,
} from '@nestjs/platform-node';
import { PaginationModule } from './pagination/pagination.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SystemConfig } from './environment/environment-types.interface';

@Module({
  imports: [
    PassportModule.register({
      session: true,
    }),
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        saveReq: true,
        setup: (cls, req: Request, res: Response) => {
          const requestId = cls.getId();
          res.setHeader('Request-Id', requestId);
          cls.set('type', 'REQUEST');

          const trace = RequestCorrelation.traceContext(
            req.headers.traceparent,
          );
          if (trace) {
            cls.set('traceId', trace.traceId);
            cls.set('parentSpanId', trace.parentSpanId);
          }

          // A sent id that is not used is reported in this request's own lines, so its trace stays whole
          const rejected = RequestCorrelation.rejected(
            req.headers['x-request-id'],
          );
          if (rejected) {
            new Logger(RequestCorrelation.name).warn(
              'X-Request-Id not used (not 1-128 characters of A-Z a-z 0-9 . _ : -): a new id was generated',
              rejected,
            );
          }
        },
        // @nest12-rollback: idGenerator: () => crypto.randomUUID(),
        // @nest12-rollback: idGenerator: () => randomUUIDv7(),
        // The caller's X-Request-Id when it is safe to use, so one id follows the request across services
        idGenerator: (req: Request) =>
          RequestCorrelation.requestId(req.headers['x-request-id']) ??
          randomUUIDv7(),
        generateId: true,
      },
    }),
    EnvironmentModule,
    DatabasesModule,
    // @nest12-rollback: ModelBootstrapModule,
    // forRoot() runs after all of AppModule's imports (and every model file) are loaded.
    ModelBootstrapModule.forRoot(),
    // @nest12-rollback: PaginateOverwriteModule, (replaced by PaginationModule)
    HealthModule,
    DocumentationHelperModule,
    CommonModule,
    TransactionManagerModule,
    CliCommandsModule,
    MailModule,
    ViewEngineModule,
    SessionManagerModule,
    AuthModule,
    UserModule,
    FileManagementModule,
    UrlManagementModule,
    // Global; links (showUrl) start with APP_URL
    PaginationModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        url: config.getOrThrow<SystemConfig>('system').url,
      }),
    }),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    NotFoundConverterInterceptor,
    ClassSerializerInterceptor,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): any {
    // @nest12-rollback: consumer.apply(MethodChangeMiddleware).forRoutes('*');
    // Named wildcard syntax (path-to-regexp v8) used by Nest 11+ routers, including the Node adapter.
    // Braces make the wildcard optional, so the root path "/" matches too ('*path' needs a segment);
    // this is what Nest 11 converted the legacy '*' to.
    // @nest12-rollback: consumer.apply(MethodChangeMiddleware).forRoutes('*path');
    consumer.apply(MethodChangeMiddleware).forRoutes('{*path}');
  }
}
