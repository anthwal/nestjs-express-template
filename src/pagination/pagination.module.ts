import { DynamicModule, Module } from '@nestjs/common';
import { PaginationService } from './services/pagination/pagination.service';
import {
  ConfigurableModuleClass,
  OPTIONS_TYPE,
} from './pagination.module-definition';
import { CursorPaginationService } from './services/cursor-pagination/cursor-pagination.service';

/**
 * Pagination of Sequelize models (replaces nestjs-sequelize-paginate).
 * Register once: PaginationModule.forRoot({...}) or forRootAsync({ useFactory, inject }); global unless
 * isGlobal: false. Inject PaginationService (alias PaginateService) for page numbers, or
 * CursorPaginationService for cursor (keyset) pagination; both use the same options.
 */
@Module({
  providers: [PaginationService, CursorPaginationService],
  exports: [PaginationService, CursorPaginationService],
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
