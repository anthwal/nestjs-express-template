import { ConfigurableModuleBuilder } from '@nestjs/common';
import { PaginateModuleOptions } from './interfaces/pagination.interface';

/**
 * forRoot() / forRootAsync() for PaginationModule (Nest's ConfigurableModuleBuilder).
 * Global by default, as nestjs-sequelize-paginate was (isGlobal: true).
 */
export const {
  ConfigurableModuleClass,
  MODULE_OPTIONS_TOKEN: PAGINATE_OPTIONS,
  OPTIONS_TYPE,
  ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<PaginateModuleOptions>()
  .setClassMethodName('forRoot')
  .setExtras({ isGlobal: true }, (definition, extras) => ({
    ...definition,
    global: extras.isGlobal,
  }))
  .build();
