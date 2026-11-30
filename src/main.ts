// First: OpenTelemetry must patch http and pg before anything loads them (off without an OTLP endpoint)
import './instrumentation';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import {
  CorsConfig,
  SystemConfig,
  ViewConfig,
} from './environment/environment-types.interface';
import {
  INestApplication,
  Logger,
  UnprocessableEntityException,
  ValidationError,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { ClusterModule } from './cluster/cluster.module';
import { SetupClusterService } from './cluster/services/setup-cluster/setup-cluster.service';
import { useContainer } from 'class-validator';
import { ContextInterceptor } from './helpers/interceptors/context/context.interceptor';
import { NotFoundConverterInterceptor } from './helpers/interceptors/not-found-converter/not-found-converter.interceptor';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ErrorValidationFormatFilter } from './helpers/filters/error-validation-format/error-validation-format.filter';
import { LoggingService } from './services/logging/logging.service';
// @nest12-rollback: import helmet from 'helmet';
import { SessionConfigService } from './session-manager/services/session-config/session-config.service';
// @nest12-rollback: import flash from 'connect-flash'; (replaced by FlashService)
import { SessionMapPreviousUrlInterceptor } from './session-manager/interceptors/session-map-previous-url/session-map-previous-url-interceptor.service';
import { RedirectFromLoginFilter } from './session-manager/filters/redirect-to-login/redirect-to-login.filter';
import { SetupIntendInterceptor } from './session-manager/interceptors/setup-intend/setup-intend.interceptor';
// @nest12-rollback: import { KillForApiInterceptor } from './session-manager/interceptors/kill-for-api/kill-for-api.interceptor';
import { registerApplicationContext } from './common/application-context';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';

async function bootstrap() {
  // bufferLogs: startup lines wait for app.useLogger(LoggingService) below, so they follow LOG_FORMAT too
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter(),
    { bufferLogs: true },
  );
  // On any shutdown signal Nest knows (undefined = all of ShutdownSignal: SIGTERM, SIGINT, SIGHUP, …):
  // stop taking new connections, let in-flight requests finish, then run the onModuleDestroy /
  // beforeApplicationShutdown / onApplicationShutdown hooks (database pool, etc.).
  // useProcessExit: exit with process.exit() once the hooks finish, instead of Nest's default of
  // re-raising the signal: a Node process running as PID 1 in a container ignores a signal it has no
  // handler for, so the re-raised SIGTERM would do nothing and the container would wait for SIGKILL.
  app.enableShutdownHooks(undefined, { useProcessExit: true });
  app.useLogger(app.get<LoggingService>(LoggingService));
  registerApplicationContext(app);

  const config = app.get(ConfigService);
  app.enableCors({
    exposedHeaders: ['request-id', 'date', 'content-type', 'content-length'],
    origin: config.getOrThrow<CorsConfig>('cors').origins,
  });
  // @nest12-rollback: helmet replaced by the native app.useSecurityHeaders() (same Helmet 8 defaults).
  // app.use(
  //   helmet({
  //     referrerPolicy: {
  //       policy: ['origin-when-cross-origin'],
  //     },
  //     dnsPrefetchControl: false,
  //     xXssProtection: false,
  //     hidePoweredBy: true,
  //   }),
  // );
  app.useSecurityHeaders({
    referrerPolicy: {
      policy: ['origin-when-cross-origin'],
    },
    // false = do not send the X-DNS-Prefetch-Control header (was dnsPrefetchControl: false)
    xDnsPrefetchControl: false,
    // false = do not send the legacy X-XSS-Protection header
    xXssProtection: false,
    // true = REMOVE the X-Powered-By header (was hidePoweredBy: true)
    xPoweredBy: true,
  });

  useContainer(app.select(AppModule), { fallbackOnErrors: true });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      exceptionFactory(errors: ValidationError[]) {
        return new UnprocessableEntityException(
          errors,
          'The given data was invalid.',
        );
      },
    }),
  );

  // @nest12-rollback: app.useGlobalFilters(new ErrorValidationFormatFilter());
  // From DI: the filter flashes through FlashService
  app.useGlobalFilters(app.get(ErrorValidationFormatFilter));
  app.useGlobalFilters(app.get(RedirectFromLoginFilter));
  app.enableVersioning({ type: VersioningType.URI, prefix: 'api/v' });
  setupApiDocumentation(app);

  app.use(await app.get<SessionConfigService>(SessionConfigService).session());
  // @nest12-rollback: app.use(flash()); (FlashService reads and writes session.flash directly)
  app.useGlobalInterceptors(
    app.get(NotFoundConverterInterceptor),
    app.get(SessionMapPreviousUrlInterceptor),
    app.get(SetupIntendInterceptor),
    // @nest12-rollback: app.get(KillForApiInterceptor),
    // (it destroyed the session a request arrived with: an admin's, when the app's token or refresh call
    // carried the admin host's cookie. Stateless routes no longer write the session, so with
    // saveUninitialized false nothing is left behind to clean up.)
    new ContextInterceptor(),
  );

  const viewConfig = config.getOrThrow<ViewConfig>('view');
  app.useStaticAssets(viewConfig.publicPath);
  app.setBaseViewsDir(viewConfig.viewPath);
  app.setViewEngine('twig');

  await app.listen(config.getOrThrow<SystemConfig>('system').port);
}

/**
 * Start cluster to handle main application
 */
async function clusterStart() {
  // @nest12-rollback: const app = await NestFactory.create(ClusterModule);
  // The cluster manager serves no HTTP; without an adapter NestFactory.create() falls back to Express.
  const app = await NestFactory.createApplicationContext(ClusterModule, {
    bufferLogs: true,
  });
  // The cluster primary's own lines (worker starts, exits, restarts) in the same format as the app's
  app.useLogger(app.get(LoggingService));
  const clusterService = app.get(SetupClusterService);
  // Only a cluster primary has workers to stop (SetupClusterService.beforeApplicationShutdown). In a worker
  // or a single process, the app created by bootstrap() listens for the signals instead.
  if (clusterService.isClusterPrimary()) {
    // useProcessExit: see bootstrap()
    app.enableShutdownHooks(undefined, { useProcessExit: true });
  }
  clusterService.start(bootstrap);
  return app;
}

/**
 * Setup documentation builder
 * @param app
 */
function setupApiDocumentation(app: INestApplication) {
  const options = new DocumentBuilder()
    .setTitle('Api for {CHANGE TEMPLATE NAME}')
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      name: 'JWT',
      description: 'Enter JWT token',
      in: 'header',
    })
    .build();

  const document = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup('api-documentation', app, document);
}

clusterStart()
  .then((app) => {
    const clusterService = app.get(SetupClusterService);
    clusterService.closeEvent.asObservable().subscribe(() => process.exit());
  })
  // @nest12-rollback: .catch((err) => console.error(err));
  .catch((err: unknown) => new Logger(clusterStart.name).error(err));

//todo: replace @nestjs/terminus nestjs-command nestjs-form-data @nestjs-modules/mailer @nestjs/sequelize internal imports to the current api boundary, and check feasibility of pagination-sample.ts
