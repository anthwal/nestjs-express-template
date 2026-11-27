import { Inject, Injectable } from '@nestjs/common';
import type { Attributes, FindAndCountOptions, Model } from 'sequelize';
import { PAGINATE_OPTIONS } from '../../pagination.module-definition';
import type {
  PaginateLinks,
  PaginateMeta,
  PaginateModuleOptions,
  PaginateOptions,
  PaginateResult,
} from '../../interfaces/pagination.interface';
import { DEFAULT_PAGINATE_OPTIONS } from '../../pagination.constants';

/**
 * Paginates Sequelize models. Replaces nestjs-sequelize-paginate's PaginateService (and the template's
 * OverwritePaginateService) with the same findAllPaginate() call and result shape.
 */
@Injectable()
export class PaginationService {
  private readonly settings: Required<PaginateModuleOptions>;

  constructor(@Inject(PAGINATE_OPTIONS) options: PaginateModuleOptions) {
    this.settings = { ...DEFAULT_PAGINATE_OPTIONS, ...this.defined(options) };
  }

  /**
   * Returns one page of a model's rows, with page details and (showUrl) links to other pages.
   *
   * With `include`, pass `distinct: true` (and `col`) in findOptions, so the total counts parent rows,
   * not joined rows.
   * @param options page, page size ("offset"), path, and the model
   * @param findOptions Sequelize options: where, order, include, attributes, …
   */
  public async findAllPaginate<M extends Model>(
    options: PaginateOptions<M>,
    findOptions: FindAndCountOptions<Attributes<M>> = {},
  ): Promise<PaginateResult<M>> {
    if (!options.model) {
      throw new Error('findAllPaginate() needs the model to paginate');
    }
    const settings = {
      ...this.settings,
      ...this.defined(options),
      // Either level can switch these on, as before (@PaginateQuery() passes showOffset: false)
      showUrl: !!(options.showUrl || this.settings.showUrl),
      showOffset: !!(options.showOffset || this.settings.showOffset),
    };

    const page = this.positiveInteger(options.page) ?? settings.defaultPage;
    const offset = Math.min(
      this.positiveInteger(options.offset) ?? settings.defaultOffset,
      settings.maxOffset,
    );

    const { count, rows } = await options.model.findAndCountAll({
      ...findOptions,
      limit: offset,
      offset: (page - 1) * offset,
    });

    // With `group`, Sequelize returns one count per group
    const totalItems = Array.isArray(count) ? count.length : count;
    const totalPages = Math.ceil(totalItems / offset);
    const meta: PaginateMeta = {
      page,
      nextPage: page < totalPages ? page + 1 : null,
      prevPage: page > 1 ? page - 1 : null,
      offset,
      totalItems,
      itemCount: rows.length,
      totalPages,
    };
    const links = this.links(meta, options.path ?? '', settings);

    if (settings.structure === 'segmented') {
      return {
        meta,
        items: rows,
        ...(settings.showUrl ? { links } : {}),
      };
    }

    return {
      ...meta,
      items: rows,
      ...(settings.showUrl ? links : {}),
    };
  }

  /**
   * Links to the next, previous, first and last pages
   * @param meta
   * @param path
   * @param settings
   * @protected
   */
  protected links(
    meta: PaginateMeta,
    path: string,
    settings: Required<PaginateModuleOptions>,
  ): PaginateLinks {
    const base = `${settings.url ?? ''}${path}`;
    const pageUrl = (page: number) =>
      `${base}?page=${page}${settings.showOffset ? `&offset=${meta.offset}` : ''}`;

    return {
      nextUrl: meta.nextPage ? pageUrl(meta.nextPage) : null,
      prevUrl: meta.prevPage ? pageUrl(meta.prevPage) : null,
      firstUrl: pageUrl(1),
      lastUrl: pageUrl(Math.max(meta.totalPages, 1)),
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
