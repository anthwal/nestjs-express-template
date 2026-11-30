import type { DynamicModule, FactoryProvider } from '@nestjs/common';
import type { ModelCtor } from 'sequelize-typescript';
import { ConnectionNames } from '../connection-names';

type Registry = typeof import('./default-connection-models');
type Bootstrap = typeof import('./model-bootstrap.module');
type NestSequelize = typeof import('@nestjs/sequelize');

/**
 * Loads the module before any model is registered (the order that produced
 * 0 providers with the previous implementation), with fresh module state.
 */
const loadFresh = (): {
  registry: Registry;
  bootstrap: Bootstrap;
  nestSequelize: NestSequelize;
} => {
  let loaded!: {
    registry: Registry;
    bootstrap: Bootstrap;
    nestSequelize: NestSequelize;
  };
  jest.isolateModules(() => {
    loaded = {
      bootstrap: require('./model-bootstrap.module') as Bootstrap,
      registry: require('./default-connection-models') as Registry,
      nestSequelize: require('@nestjs/sequelize') as NestSequelize,
    };
  });
  return loaded;
};

const testModel = (name: string): ModelCtor =>
  ({ [name]: class {} })[name] as unknown as ModelCtor;

const providersOf = (module: DynamicModule): FactoryProvider[] =>
  ((module.imports ?? [])[0] as DynamicModule).providers as FactoryProvider[];

const reporting = 'reporting' as ConnectionNames;

describe('ModelBootstrapModule', () => {
  it('should create providers for models registered after the module file was loaded', () => {
    const { registry, bootstrap, nestSequelize } = loadFresh();
    const lateModel = testModel('LateModel');
    registry.RegisterModel()(lateModel);

    const providers = providersOf(bootstrap.ModelBootstrapModule.forRoot());

    expect(providers.map((provider) => provider.provide)).toEqual([
      nestSequelize.getModelToken(lateModel, ConnectionNames.DefaultConnection),
    ]);
    expect(() =>
      new bootstrap.ModelBootstrapModule().onModuleInit(),
    ).not.toThrow();
  });

  it('should create providers on the connection each model is registered for', () => {
    const { registry, bootstrap, nestSequelize } = loadFresh();
    const defaultModel = testModel('DefaultModel');
    const reportModel = testModel('ReportModel');
    registry.RegisterModel()(defaultModel);
    registry.RegisterModel(reporting)(reportModel);

    const providers = providersOf(bootstrap.ModelBootstrapModule.forRoot());

    expect(
      providers.map((provider) => [provider.provide, provider.inject?.[0]]),
    ).toEqual([
      [
        nestSequelize.getModelToken(
          defaultModel,
          ConnectionNames.DefaultConnection,
        ),
        nestSequelize.getConnectionToken(ConnectionNames.DefaultConnection),
      ],
      [
        nestSequelize.getModelToken(reportModel, reporting),
        nestSequelize.getConnectionToken(reporting),
      ],
    ]);
  });

  it('should return the same module for repeated forRoot() calls', () => {
    const { bootstrap } = loadFresh();

    expect(bootstrap.ModelBootstrapModule.forRoot()).toBe(
      bootstrap.ModelBootstrapModule.forRoot(),
    );
  });

  it('should fail on init when a model is registered after forRoot() was evaluated', () => {
    const { registry, bootstrap } = loadFresh();
    registry.RegisterModel()(testModel('EarlyModel'));
    bootstrap.ModelBootstrapModule.forRoot();
    registry.RegisterModel(reporting)(testModel('TooLateModel'));

    expect(() => new bootstrap.ModelBootstrapModule().onModuleInit()).toThrow(
      'TooLateModel (connection: reporting)',
    );
  });

  it('should set the model statics and return the connection repository', () => {
    const { registry, bootstrap } = loadFresh();
    const model = testModel('StaticsModel') as ModelCtor &
      Record<string, unknown>;
    registry.RegisterModel()(model);
    const [provider] = providersOf(bootstrap.ModelBootstrapModule.forRoot());
    const eventEmitter = {};
    const eventCallback = {};
    const urlBuilder = {};
    const getRepository = jest.fn().mockReturnValue('repository');

    expect(
      provider.useFactory(
        { getRepository },
        eventEmitter,
        eventCallback,
        urlBuilder,
      ),
    ).toEqual('repository');
    expect(getRepository).toHaveBeenCalledWith(model);
    expect(model.EventEmitter).toBe(eventEmitter);
    expect(model.EventCallBackService).toBe(eventCallback);
    expect(model.UrlGenerator).toBe(urlBuilder);
    expect(
      provider.useFactory(undefined, eventEmitter, eventCallback, urlBuilder),
    ).toBe(model);
  });
});

describe('RegisterModel', () => {
  it('should keep models per connection, without duplicates', () => {
    const { registry } = loadFresh();
    const defaultModel = testModel('DefaultModel');
    const reportModel = testModel('ReportModel');

    registry.RegisterModel()(defaultModel);
    registry.RegisterModel()(defaultModel);
    registry.RegisterModel(reporting)(reportModel);

    expect(
      registry.getConnectionModels(ConnectionNames.DefaultConnection),
    ).toEqual([defaultModel]);
    expect(registry.getConnectionModels(reporting)).toEqual([reportModel]);
    expect(registry.getConnectionModels('unknown')).toEqual([]);
    expect(registry.DefaultConnectionModels).toBe(
      registry.getConnectionModels(ConnectionNames.DefaultConnection),
    );
  });
});
