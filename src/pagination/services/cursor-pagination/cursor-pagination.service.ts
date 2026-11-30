import { Inject, Injectable } from '@nestjs/common';
import { DataTypes, Op } from 'sequelize';
import type {
  Attributes,
  FindOptions,
  Model,
  ModelStatic,
  Order,
  WhereOptions,
} from 'sequelize';
import { PAGINATE_OPTIONS } from '../../pagination.module-definition';
import type {
  CursorDirection,
  CursorPaginateLinks,
  CursorPaginateMeta,
  CursorPaginateOptions,
  CursorPaginateResult,
  PaginateModuleOptions,
} from '../../interfaces/pagination.interface';
import { DEFAULT_PAGINATE_OPTIONS } from '../../pagination.constants';
import { InvalidCursorException } from '../../exceptions/invalid-cursor.exception';

type SortColumn = [attribute: string, direction: CursorDirection];
type CursorValue = string | number | boolean;

/** Content of an encoded cursor */
interface CursorPayload {
  /** Sort order the cursor was issued for, e.g. "created_at:DESC,id:DESC" */
  o: string;
  /** "n": the items after the position, "p": the items before it */
  d: 'n' | 'p';
  /** Sort column values of the row the cursor points at, in sort order */
  v: CursorValue[];
}

/**
 * Cursor (keyset) pagination of Sequelize models.
 *
 * A cursor is the position of a row in the sort order: the next page is the rows after the last item,
 * the previous page the rows before the first item. Unlike page numbers, it stays fast on any page
 * (no OFFSET scan) and does not skip or repeat rows when rows are added or removed between requests.
 * There is no total count and no jumping to page N: only next / previous / first.
 *
 * Requirements:
 * - Sort columns must be attributes of the model, NOT NULL, and selected (when `attributes` is used).
 *   The primary key is added as the last sort column when missing, so every position is unique.
 * - Index the sort columns (e.g. `(created_at, id)`) on large tables.
 * - Timestamps: cursors carry JS Dates (millisecond precision). Rows whose timestamp has microseconds
 *   (Postgres `now()` defaults; rows written by Sequelize are fine) can be skipped at a page boundary
 *   when several share one millisecond. Use `DataType.DATE(3)` columns, or sort by a time-ordered id.
 *
 * Cursors are base64url JSON, not encrypted: clients can read the sort values of the edge rows (only
 * sort by columns that are fine to expose). Altered cursors cannot reach other rows than the query's
 * own `where` allows; malformed ones are answered with InvalidCursorException (422).
 */
@Injectable()
export class CursorPaginationService {
  private readonly settings: Required<PaginateModuleOptions>;

  constructor(@Inject(PAGINATE_OPTIONS) options: PaginateModuleOptions) {
    this.settings = { ...DEFAULT_PAGINATE_OPTIONS, ...this.defined(options) };
  }

  /**
   * Returns the page after (or before) the cursor, with cursors and (showUrl) links to the next and
   * previous pages.
   *
   * hasPrevPage is not checked with an extra query on pages reached with a next cursor: it is true
   * there. If all earlier rows were removed meanwhile, the previous page is empty (use links.firstUrl).
   * @param options cursor, limit, sort order, path, and the model
   * @param findOptions Sequelize options: where, include, attributes, … (not order, limit or offset)
   */
  public async findAllCursorPaginate<M extends Model>(
    options: CursorPaginateOptions<M>,
    findOptions: FindOptions<Attributes<M>> = {},
  ): Promise<CursorPaginateResult<M>> {
    const { model } = options;
    if (!model) {
      throw new Error('findAllCursorPaginate() needs the model to paginate');
    }
    if (findOptions.order) {
      throw new Error(
        'findAllCursorPaginate() takes the sort columns as options.order, not findOptions.order',
      );
    }

    const limit = Math.min(
      this.positiveInteger(options.limit) ?? this.settings.defaultOffset,
      this.settings.maxOffset,
    );
    const order = this.sortColumns(model, options.order);
    const cursor = options.cursor
      ? this.decode(options.cursor, model, order)
      : null;
    const backwards = cursor?.d === 'p';

    const keyset = cursor ? this.keysetWhere(order, cursor.v, backwards) : null;
    const where =
      keyset && findOptions.where
        ? { [Op.and]: [findOptions.where, keyset] }
        : (keyset ?? findOptions.where);

    // Backwards: read the rows before the cursor in reversed order, then flip them back.
    // One row more than the limit tells whether there is a further page in the read direction.
    const rows = await model.findAll({
      ...findOptions,
      where: where as WhereOptions<Attributes<M>>,
      order: order.map(([attribute, direction]) => [
        attribute,
        backwards ? this.reverse(direction) : direction,
      ]) as Order,
      limit: limit + 1,
      offset: undefined,
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    if (backwards) {
      items.reverse();
    }

    const hasNextPage = backwards ? true : hasMore;
    const hasPrevPage = backwards ? hasMore : cursor !== null;
    const first = items.at(0);
    const last = items.at(-1);
    const meta: CursorPaginateMeta = {
      limit,
      itemCount: items.length,
      hasNextPage,
      hasPrevPage,
      nextCursor: hasNextPage && last ? this.encode('n', last, order) : null,
      prevCursor: hasPrevPage && first ? this.encode('p', first, order) : null,
    };

    const showUrl = !!(options.showUrl || this.settings.showUrl);
    return {
      items,
      meta,
      ...(showUrl ? { links: this.links(meta, options) } : {}),
    };
  }

  /**
   * The sort columns, checked against the model, with the primary key added when missing
   * @param model
   * @param order
   * @protected
   */
  protected sortColumns(
    model: ModelStatic<Model>,
    order: SortColumn[] = [],
  ): SortColumn[] {
    const attributes = model.getAttributes();
    const columns: SortColumn[] = [];

    for (const [attribute, direction] of order) {
      if (!Object.hasOwn(attributes, attribute)) {
        throw new Error(
          `Cursor sort column "${attribute}" is not an attribute of ${model.name}`,
        );
      }
      if (direction !== 'ASC' && direction !== 'DESC') {
        throw new Error(
          `Cursor sort direction of "${attribute}" must be ASC or DESC`,
        );
      }
      if (columns.some(([existing]) => existing === attribute)) {
        throw new Error(`Cursor sort column "${attribute}" is listed twice`);
      }
      columns.push([attribute, direction]);
    }

    // The primary key makes every position unique; it follows the direction of the last column
    const direction = columns.at(-1)?.[1] ?? 'ASC';
    for (const key of model.primaryKeyAttributes) {
      if (!columns.some(([existing]) => existing === key)) {
        columns.push([key, direction]);
      }
    }

    if (columns.length === 0) {
      throw new Error(
        `${model.name} has no primary key; pass the sort columns as options.order`,
      );
    }
    return columns;
  }

  /**
   * Rows after the cursor position in sort order (before it when backwards), for any mix of directions:
   * (a > x) OR (a = x AND b > y) OR … — plain comparisons, so it works on every dialect.
   * @param order
   * @param values
   * @param backwards
   * @protected
   */
  protected keysetWhere(
    order: SortColumn[],
    values: unknown[],
    backwards: boolean,
  ): WhereOptions {
    return {
      [Op.or]: order.map(([attribute, direction], index) => {
        const ascending = (direction === 'ASC') !== backwards;
        return {
          ...Object.fromEntries(
            order
              .slice(0, index)
              .map(([previous], previousIndex) => [
                previous,
                values[previousIndex],
              ]),
          ),
          [attribute]: { [ascending ? Op.gt : Op.lt]: values[index] },
        };
      }),
    };
  }

  /**
   * Cursor pointing at a row
   * @param direction
   * @param row
   * @param order
   * @protected
   */
  protected encode(
    direction: CursorPayload['d'],
    row: Model | Record<string, unknown>,
    order: SortColumn[],
  ): string {
    const values = order.map(([attribute]) => {
      const value: unknown =
        typeof row.get === 'function'
          ? (row as Model).get(attribute)
          : (row as Record<string, unknown>)[attribute];

      if (value instanceof Date) {
        return value.toISOString();
      }
      if (
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        return value;
      }
      throw new Error(
        value === null || value === undefined
          ? `Cursor sort column "${attribute}" is null or not selected; sort columns must be NOT NULL and included in attributes`
          : `Cursor sort column "${attribute}" has an unsupported value type`,
      );
    });

    const payload: CursorPayload = {
      o: this.signature(order),
      d: direction,
      v: values,
    };
    return Buffer.from(JSON.stringify(payload)).toString('base64url');
  }

  /**
   * The cursor's direction and values, or InvalidCursorException
   * @param cursor
   * @param model
   * @param order
   * @protected
   */
  protected decode(
    cursor: string,
    model: ModelStatic<Model>,
    order: SortColumn[],
  ): { d: CursorPayload['d']; v: unknown[] } {
    let payload: unknown;
    try {
      payload = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    } catch {
      throw new InvalidCursorException();
    }

    if (!this.isPayload(payload)) {
      throw new InvalidCursorException();
    }
    if (payload.o !== this.signature(order)) {
      throw new InvalidCursorException(
        'The cursor belongs to another sort order.',
      );
    }
    if (payload.v.length !== order.length) {
      throw new InvalidCursorException();
    }

    // Date columns are compared as Dates, so each dialect gets its own date format
    const attributes = model.getAttributes();
    const values = payload.v.map((value, index) => {
      if (!(attributes[order[index][0]].type instanceof DataTypes.DATE)) {
        return value;
      }
      const date = new Date(value as string);
      if (typeof value !== 'string' || Number.isNaN(date.getTime())) {
        throw new InvalidCursorException();
      }
      return date;
    });

    return { d: payload.d, v: values };
  }

  /**
   * Whether a decoded value has the cursor's shape (only plain values: no objects reach the query)
   * @param payload
   * @protected
   */
  protected isPayload(payload: unknown): payload is CursorPayload {
    if (typeof payload !== 'object' || payload === null) {
      return false;
    }
    const { o, d, v } = payload as Partial<CursorPayload>;
    return (
      typeof o === 'string' &&
      (d === 'n' || d === 'p') &&
      Array.isArray(v) &&
      v.every((value) => ['string', 'number', 'boolean'].includes(typeof value))
    );
  }

  /**
   * Sort order as text, stored in cursors to reject ones issued for another order
   * @param order
   * @protected
   */
  protected signature(order: SortColumn[]): string {
    return order
      .map(([attribute, direction]) => `${attribute}:${direction}`)
      .join(',');
  }

  /**
   * @param direction
   * @protected
   */
  protected reverse(direction: CursorDirection): CursorDirection {
    return direction === 'ASC' ? 'DESC' : 'ASC';
  }

  /**
   * Links to the next, previous and first pages
   * @param meta
   * @param options
   * @protected
   */
  protected links(
    meta: CursorPaginateMeta,
    options: CursorPaginateOptions<Model>,
  ): CursorPaginateLinks {
    const base = `${options.url ?? this.settings.url ?? ''}${options.path ?? ''}`;
    const showLimit = !!(options.showLimit || this.settings.showOffset);
    const pageUrl = (cursor?: string) => {
      const query = new URLSearchParams();
      if (cursor) {
        query.set('cursor', cursor);
      }
      if (showLimit) {
        query.set('limit', String(meta.limit));
      }
      const search = query.toString();
      return search ? `${base}?${search}` : base;
    };

    return {
      nextUrl: meta.nextCursor ? pageUrl(meta.nextCursor) : null,
      prevUrl: meta.prevCursor ? pageUrl(meta.prevCursor) : null,
      firstUrl: pageUrl(),
    };
  }

  /**
   * The value when it is a whole number above 0, otherwise null (use the default)
   * @param value
   * @protected
   */
  protected positiveInteger(value: unknown): number | null {
    const number = Number(value);
    return value !== null && Number.isInteger(number) && number > 0
      ? number
      : null;
  }

  /**
   * The options without undefined/null values, so they do not hide the defaults
   * @param options
   * @protected
   */
  protected defined<T extends object>(options: T): Partial<T> {
    return Object.fromEntries(
      Object.entries(options ?? {}).filter(
        ([, value]) => value !== undefined && value !== null,
      ),
    ) as Partial<T>;
  }
}
