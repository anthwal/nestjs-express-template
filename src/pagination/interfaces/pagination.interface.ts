import type { Model, ModelStatic } from 'sequelize';

/**
 * Module options, set with PaginationModule.forRoot() / forRootAsync().
 * Same names as nestjs-sequelize-paginate's PaginateModuleOptions.
 */
export interface PaginateModuleOptions {
  /** Base url put before the path in links, e.g. "https://api.example.com". Unset: relative links */
  url?: string | null;
  /** Add the next/prev/first/last links to results */
  showUrl?: boolean;
  /** "simple": meta fields next to items; "segmented": { meta, items, links } */
  structure?: 'simple' | 'segmented';
  /** Kept for compatibility with nestjs-sequelize-paginate; it never had an effect */
  details?: 'necessary' | 'complete';
  /** Page when the request has none */
  defaultPage?: number;
  /** Items per page when the request has none */
  defaultOffset?: number;
  /** Largest items per page a request may ask for (larger values are lowered to it) */
  maxOffset?: number;
  /** Keep the requested offset in the links */
  showOffset?: boolean;
}

/**
 * Options of one findAllPaginate() call; they override the module options.
 * Same names as nestjs-sequelize-paginate's PaginateOptions ("offset" is the page size).
 */
export interface PaginateOptions<M extends Model = Model> {
  model?: ModelStatic<M>;
  page?: number | null;
  offset?: number | null;
  path?: string;
  url?: string | null;
  showOffset?: boolean;
  showUrl?: boolean;
  structure?: 'simple' | 'segmented';
  details?: 'necessary' | 'complete';
}

/**
 * What @PaginateQuery() gives the handler: the request's path, page and page size
 */
export interface PaginateQueryInterface {
  path: string;
  page: number | null;
  offset: number | null;
  showOffset: boolean;
}

export interface PaginateMeta {
  page: number;
  nextPage: number | null;
  prevPage: number | null;
  /** Items per page */
  offset: number;
  totalItems: number;
  /** Items on this page */
  itemCount: number;
  totalPages: number;
}

export interface PaginateLinks {
  nextUrl: string | null;
  prevUrl: string | null;
  firstUrl: string;
  lastUrl: string;
}

/** structure "simple" */
export type SimplePaginateResult<M> = PaginateMeta & {
  items: M[];
} & Partial<PaginateLinks>;

/** structure "segmented" */
export interface SegmentedPaginateResult<M> {
  meta: PaginateMeta;
  items: M[];
  links?: PaginateLinks;
}

export type PaginateResult<M> =
  SimplePaginateResult<M> | SegmentedPaginateResult<M>;

/** Sort direction of a cursor sort column */
export type CursorDirection = 'ASC' | 'DESC';

/**
 * Options of one CursorPaginationService.findAllCursorPaginate() call; they override the module options
 * (defaultOffset / maxOffset are the default / largest `limit`, showOffset keeps `limit` in the links;
 * the module's `structure` does not apply: cursor results always have one shape).
 */
export interface CursorPaginateOptions<M extends Model = Model> {
  model?: ModelStatic<M>;
  /** The cursor from the request (nextCursor / prevCursor of an earlier result). Unset: first page */
  cursor?: string | null;
  /** Items per page */
  limit?: number | null;
  /**
   * Sort columns (model attributes, NOT NULL). The primary key is added as the last column when missing,
   * so the order is always unique. Default: primary key ascending.
   */
  order?: [attribute: string, direction: CursorDirection][];
  path?: string;
  url?: string | null;
  showUrl?: boolean;
  /** Keep the requested limit in the links */
  showLimit?: boolean;
}

export interface CursorPaginateMeta {
  /** Items per page */
  limit: number;
  /** Items on this page */
  itemCount: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  nextCursor: string | null;
  prevCursor: string | null;
}

export interface CursorPaginateLinks {
  nextUrl: string | null;
  prevUrl: string | null;
  firstUrl: string;
}

/** One shape only (no `structure` option): links are present when showUrl is on */
export interface CursorPaginateResult<M> {
  items: M[];
  meta: CursorPaginateMeta;
  links?: CursorPaginateLinks;
}
