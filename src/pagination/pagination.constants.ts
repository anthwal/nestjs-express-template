import { PaginateModuleOptions } from './interfaces/pagination.interface';

/**
 * Defaults of nestjs-sequelize-paginate, plus maxOffset (no limit before)
 */
export const DEFAULT_PAGINATE_OPTIONS: Required<PaginateModuleOptions> = {
  url: null,
  showUrl: false,
  structure: 'simple',
  details: 'complete',
  defaultPage: 1,
  defaultOffset: 5,
  maxOffset: 100,
  showOffset: false,
};
