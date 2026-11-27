/**
 * Public API of the pagination module. Code that used nestjs-sequelize-paginate only changes its import
 * path: `from 'nestjs-sequelize-paginate'` → `from '<relative path>/pagination'`; the names below include
 * the old ones (PaginateModule, PaginateService).
 */
export {
  PaginationModule,
  PaginationModule as PaginateModule,
} from './pagination.module';
export {
  PaginationService,
  PaginationService as PaginateService,
} from './services/pagination/pagination.service';
export {
  PaginateQuery,
  paginateQuery,
} from './decorators/paginate-query/paginate-query.decorator';
export { PaginateQueryDto } from './dtos/paginate-query.dto';
export { PAGINATE_OPTIONS } from './pagination.module-definition';
export { DEFAULT_PAGINATE_OPTIONS } from './pagination.constants';
export * from './interfaces/pagination.interface';
