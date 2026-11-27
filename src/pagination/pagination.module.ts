import { DynamicModule, Module } from '@nestjs/common';
import { PaginationService } from './services/pagination/pagination.service';
import {
  ConfigurableModuleClass,
  OPTIONS_TYPE,
} from './pagination.module-definition';

/**
 * Pagination of Sequelize models (replaces nestjs-sequelize-paginate).
 * Register once: PaginationModule.forRoot({...}) or forRootAsync({ useFactory, inject }); global unless
 * isGlobal: false. Inject PaginationService (alias PaginateService) where needed.
 */
@Module({
  providers: [PaginationService],
  exports: [PaginationService],
})
export class PaginationModule extends ConfigurableModuleClass {
  /**
   * Options are optional, as with nestjs-sequelize-paginate's forRoot()
   * @param options
   */
  public static forRoot(options: typeof OPTIONS_TYPE = {}): DynamicModule {
    return super.forRoot(options);
  }
}
