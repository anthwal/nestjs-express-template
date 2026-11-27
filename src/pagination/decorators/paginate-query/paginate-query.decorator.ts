import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { PaginateQueryInterface } from '../../interfaces/pagination.interface';

/**
 * Reads the pagination query of the request: `?page=2&offset=10` ("offset" is the page size).
 * Values that are not whole numbers above 0 become null, so findAllPaginate() uses its defaults.
 * @param data "all" keeps the requested offset in the pagination links
 * @param context
 */
export function paginateQuery(
  data: 'all' | undefined,
  context: ExecutionContext,
): PaginateQueryInterface {
  const request = context.switchToHttp().getRequest<Request>();
  const query = request.query;

  return {
    // The path that was requested (route parameters filled in), for the links to other pages
    path: new URL(request.originalUrl, 'http://localhost').pathname,
    page: positiveInteger(query.page),
    offset: positiveInteger(query.offset),
    showOffset: data === 'all',
  };
}

/**
 * The value when it is a single whole number above 0, otherwise null
 * @param value
 */
function positiveInteger(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return null;
  }
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

/**
 * Same use as nestjs-sequelize-paginate's decorator:
 * `@PaginateQuery('all') paginateQuery: PaginateQueryInterface`
 *
 * (It read the request from the decorator's second argument, which has been the ExecutionContext since
 * Nest 6, so it no longer worked.)
 *
 * @deprecated Kept so code written for nestjs-sequelize-paginate works after changing its import.
 * Use `@Query() query: PaginateQueryDto` instead: invalid values get a 422 instead of silently using the
 * defaults, and Swagger documents page/offset (it cannot see inside custom parameter decorators).
 */
export const PaginateQuery = createParamDecorator(paginateQuery);
