import { DynamicModule, Module, OnModuleInit, Provider } from '@nestjs/common';
import {
  getConnectionToken,
  getModelToken,
  SequelizeModule,
} from '@nestjs/sequelize';
import { ConnectionModels } from './default-connection-models';
// @nest12-rollback: v12 packages only expose their root entry point; ConnectionNames.DefaultConnection holds the same value ('default').
// import { DEFAULT_CONNECTION_NAME } from '@nestjs/sequelize/dist/sequelize.constants';
// @nest12-rollback: providers are now built per connection by forRoot().
// import { DefaultConnectionModels } from './default-connection-models';
// import { ConnectionNames } from '../connection-names';
import { ModelCtor, Sequelize } from 'sequelize-typescript';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EventRegisterCallbackService } from '../../common/services/event-register-callback/event-register-callback.service';
// @nest12-rollback: not exported by @nestjs/sequelize v12, and only read when autoLoadModels is enabled (it isn't; models are passed via config.models).
// import { EntitiesMetadataStorage } from '@nestjs/sequelize/dist/entities-metadata.storage';
import { UrlBuilderService } from '../../url-management/services/url-builder/url-builder.service';
import type { BaseModel } from '../models/base.model';

// @nest12-rollback: providers were built when this file was first loaded, i.e. from a snapshot of
// the registry that depended on import order (0 providers when loaded before the model files).
// const providers: Provider[] = DefaultConnectionModels.map((model: any) => ({
//   // @nest12-rollback: DEFAULT_CONNECTION_NAME replaced by ConnectionNames.DefaultConnection.
//   // provide: getModelToken(model, DEFAULT_CONNECTION_NAME),
//   provide: getModelToken(model, ConnectionNames.DefaultConnection),
//   useFactory: (
//     connection: Sequelize,
//     eventEmitter: EventEmitter2,
//     eventRegisterCallback: EventRegisterCallbackService,
//     urlBuilder: UrlBuilderService,
//   ) => {
//     model.EventEmitter = eventEmitter;
//     model.EventCallBackService = eventRegisterCallback;
//     model.UrlGenerator = urlBuilder;
//
//     if (!connection) {
//       return model;
//     }
//     return connection.getRepository(model);
//   },
//   inject: [
//     // @nest12-rollback: DEFAULT_CONNECTION_NAME replaced by ConnectionNames.DefaultConnection.
//     // getConnectionToken(DEFAULT_CONNECTION_NAME),
//     getConnectionToken(ConnectionNames.DefaultConnection),
//     EventEmitter2,
//     EventRegisterCallbackService,
//     UrlBuilderService,
//   ],
// }));
//
// // @nest12-rollback: EntitiesMetadataStorage is internal in v12 and only used with autoLoadModels (not enabled).
// // EntitiesMetadataStorage.addEntitiesByConnection(
// //   DEFAULT_CONNECTION_NAME,
// //   DefaultConnectionModels as never,
// // );
//
// const CustomModelInjectionModule: DynamicModule = {
//   module: SequelizeModule,
//   providers,
//   exports: providers,
// };
//
// @Global()
// @Module({
//   imports: [CustomModelInjectionModule],
//   exports: [CustomModelInjectionModule],
// })
// export class ModelBootstrapModule {}

/**
 * Model class with the static services every model receives
 */
type BootstrappedModel = ModelCtor &
  Pick<
    typeof BaseModel,
    'EventEmitter' | 'EventCallBackService' | 'UrlGenerator'
  >;

/**
 * Injection provider of a model on a connection, as resolved by @InjectModel(model, connection)
 * @param model
 * @param connection
 */
function modelProvider(model: ModelCtor, connection: string): Provider {
  return {
    provide: getModelToken(model, connection),
    useFactory: (
      sequelize: Sequelize | undefined,
      eventEmitter: EventEmitter2,
      eventRegisterCallback: EventRegisterCallbackService,
      urlBuilder: UrlBuilderService,
    ) => {
      const bootstrapped = model as BootstrappedModel;
      bootstrapped.EventEmitter = eventEmitter;
      bootstrapped.EventCallBackService = eventRegisterCallback;
      bootstrapped.UrlGenerator = urlBuilder;

      if (!sequelize) {
        return model;
      }
      return sequelize.getRepository(model);
    },
    inject: [
      getConnectionToken(connection),
      EventEmitter2,
      EventRegisterCallbackService,
      UrlBuilderService,
    ],
  };
}

@Module({})
export class ModelBootstrapModule implements OnModuleInit {
  /**
   * Module built by the first forRoot() call, returned by every later call
   */
  private static rootModule?: DynamicModule;

  /**
   * Models captured by forRoot(), by connection
   */
  private static capturedModels = new Map<string, ModelCtor[]>();

  /**
   * Makes every model registered with @RegisterModel() injectable on its connection.
   *
   * Call it from AppModule only: AppModule's decorator is evaluated after all of
   * AppModule's imports, and therefore every model file, have been loaded.
   */
  public static forRoot(): DynamicModule {
    if (ModelBootstrapModule.rootModule) {
      return ModelBootstrapModule.rootModule;
    }

    const providers: Provider[] = [];
    for (const [connection, models] of ConnectionModels) {
      ModelBootstrapModule.capturedModels.set(connection, [...models]);
      providers.push(
        ...models.map((model) => modelProvider(model, connection)),
      );
    }

    const modelInjectionModule: DynamicModule = {
      module: SequelizeModule,
      providers,
      exports: providers,
    };

    ModelBootstrapModule.rootModule = {
      module: ModelBootstrapModule,
      global: true,
      imports: [modelInjectionModule],
      exports: [modelInjectionModule],
    };
    return ModelBootstrapModule.rootModule;
  }

  /**
   * Fails fast when a model was registered after forRoot() captured the registry,
   * which would otherwise surface as an unresolved model dependency elsewhere.
   */
  public onModuleInit(): void {
    const missed = [...ConnectionModels].flatMap(([connection, models]) =>
      models
        .filter(
          (model) =>
            !ModelBootstrapModule.capturedModels
              .get(connection)
              ?.includes(model),
        )
        .map((model) => `${model.name} (connection: ${connection})`),
    );

    if (missed.length) {
      throw new Error(
        `Models registered after ModelBootstrapModule.forRoot() was evaluated: ${missed.join(', ')}. ` +
          'Call ModelBootstrapModule.forRoot() from AppModule only, so it runs after every model is loaded.',
      );
    }
  }
}
