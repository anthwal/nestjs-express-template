import { DynamicModule, Global, Module, Provider } from '@nestjs/common';
import {
  getConnectionToken,
  getModelToken,
  SequelizeModule,
} from '@nestjs/sequelize';
import { DefaultConnectionModels } from './default-connection-models';
// @nest12-rollback: v12 packages only expose their root entry point; ConnectionNames.DefaultConnection holds the same value ('default').
// import { DEFAULT_CONNECTION_NAME } from '@nestjs/sequelize/dist/sequelize.constants';
import { ConnectionNames } from '../connection-names';
import { Sequelize } from 'sequelize-typescript';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EventRegisterCallbackService } from '../../common/services/event-register-callback/event-register-callback.service';
// @nest12-rollback: not exported by @nestjs/sequelize v12, and only read when autoLoadModels is enabled (it isn't; models are passed via config.models).
// import { EntitiesMetadataStorage } from '@nestjs/sequelize/dist/entities-metadata.storage';
import { UrlBuilderService } from '../../url-management/services/url-builder/url-builder.service';

const providers: Provider[] = DefaultConnectionModels.map((model: any) => ({
  // @nest12-rollback: DEFAULT_CONNECTION_NAME replaced by ConnectionNames.DefaultConnection.
  // provide: getModelToken(model, DEFAULT_CONNECTION_NAME),
  provide: getModelToken(model, ConnectionNames.DefaultConnection),
  useFactory: (
    connection: Sequelize,
    eventEmitter: EventEmitter2,
    eventRegisterCallback: EventRegisterCallbackService,
    urlBuilder: UrlBuilderService,
  ) => {
    model.EventEmitter = eventEmitter;
    model.EventCallBackService = eventRegisterCallback;
    model.UrlGenerator = urlBuilder;

    if (!connection) {
      return model;
    }
    return connection.getRepository(model);
  },
  inject: [
    // @nest12-rollback: DEFAULT_CONNECTION_NAME replaced by ConnectionNames.DefaultConnection.
    // getConnectionToken(DEFAULT_CONNECTION_NAME),
    getConnectionToken(ConnectionNames.DefaultConnection),
    EventEmitter2,
    EventRegisterCallbackService,
    UrlBuilderService,
  ],
}));

// @nest12-rollback: EntitiesMetadataStorage is internal in v12 and only used with autoLoadModels (not enabled).
// EntitiesMetadataStorage.addEntitiesByConnection(
//   DEFAULT_CONNECTION_NAME,
//   DefaultConnectionModels as never,
// );

const CustomModelInjectionModule: DynamicModule = {
  module: SequelizeModule,
  providers,
  exports: providers,
};

@Global()
@Module({
  imports: [CustomModelInjectionModule],
  exports: [CustomModelInjectionModule],
})
export class ModelBootstrapModule {}
