import { Test, TestingModule } from '@nestjs/testing';
import type { Model, ModelStatic } from 'sequelize';
import { PaginationService } from './pagination.service';
import { PAGINATE_OPTIONS } from '../../pagination.module-definition';
import {
  PaginateModuleOptions,
  SegmentedPaginateResult,
  SimplePaginateResult,
} from '../../interfaces/pagination.interface';

describe('PaginationService', () => {
  const findAndCountAll = jest.fn();
  const model = { findAndCountAll } as unknown as ModelStatic<Model>;

  /** A model with `total` rows; returns the rows of the requested window */
  const rowsOf = (total: number) =>
    findAndCountAll.mockImplementation(
      ({ limit, offset }: { limit: number; offset: number }) =>
        Promise.resolve({
          count: total,
          rows: Array.from(
            { length: Math.max(0, Math.min(limit, total - offset)) },
            (_, index) => ({ id: offset + index + 1 }),
          ),
        }),
    );

  const create = async (options: PaginateModuleOptions = {}) => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaginationService,
        { provide: PAGINATE_OPTIONS, useValue: options },
      ],
    }).compile();
    return module.get<PaginationService>(PaginationService);
  };

  beforeEach(() => findAndCountAll.mockReset());

  it('should page with the defaults (page 1, 5 per page) and the simple structure', async () => {
    rowsOf(12);
    const service = await create();

    const result = (await service.findAllPaginate({
      model,
    })) as SimplePaginateResult<Model>;

    expect(findAndCountAll).toHaveBeenCalledWith({ limit: 5, offset: 0 });
    expect(result).toEqual({
      page: 1,
      nextPage: 2,
      prevPage: null,
      offset: 5,
      totalItems: 12,
      itemCount: 5,
      totalPages: 3,
      items: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }],
    });
  });

  it('should pass the Sequelize options and count only the rows on the last page', async () => {
    rowsOf(12);
    const service = await create();

    const result = (await service.findAllPaginate(
      { model, page: 3, offset: 5 },
      { where: { active: true }, order: [['id', 'ASC']] },
    )) as SimplePaginateResult<Model>;

    expect(findAndCountAll).toHaveBeenCalledWith({
      where: { active: true },
      order: [['id', 'ASC']],
      limit: 5,
      offset: 10,
    });
    expect(result).toMatchObject({
      page: 3,
      nextPage: null,
      prevPage: 2,
      itemCount: 2,
    });
  });

  it('should return the segmented structure with links', async () => {
    rowsOf(12);
    const service = await create({
      url: 'https://api.example.com',
      structure: 'segmented',
      showUrl: true,
    });

    const result = (await service.findAllPaginate({
      model,
      page: 2,
      path: '/users',
    })) as SegmentedPaginateResult<Model>;

    expect(result.meta).toMatchObject({ page: 2, totalPages: 3 });
    expect(result.items).toHaveLength(5);
    expect(result.links).toEqual({
      nextUrl: 'https://api.example.com/users?page=3',
      prevUrl: 'https://api.example.com/users?page=1',
      firstUrl: 'https://api.example.com/users?page=1',
      lastUrl: 'https://api.example.com/users?page=3',
    });
  });

  it('should make relative links without a url, keeping the offset when asked', async () => {
    rowsOf(12);
    const service = await create({ showUrl: true });

    const result = (await service.findAllPaginate({
      model,
      page: 1,
      offset: 4,
      path: '/users',
      showOffset: true,
    })) as SimplePaginateResult<Model>;

    expect(result).toMatchObject({
      nextUrl: '/users?page=2&offset=4',
      prevUrl: null,
      firstUrl: '/users?page=1&offset=4',
      lastUrl: '/users?page=3&offset=4',
    });
  });

  it('should let either the module or the call switch the links on', async () => {
    rowsOf(3);
    const moduleOn = await create({ showUrl: true });
    const callOn = await create();

    expect(
      await moduleOn.findAllPaginate({ model, showUrl: false }),
    ).toHaveProperty('firstUrl');
    expect(
      await callOn.findAllPaginate({ model, showUrl: true }),
    ).toHaveProperty('firstUrl');
    expect(await callOn.findAllPaginate({ model })).not.toHaveProperty(
      'firstUrl',
    );
  });

  it.each([
    ['zero', 0],
    ['negative', -2],
    ['fractional', 1.5],
    ['not a number', 'abc'],
    ['null', null],
  ])('should use the default page for a %s page', async (_, page) => {
    rowsOf(12);
    const service = await create({ defaultPage: 1, defaultOffset: 5 });

    await service.findAllPaginate({ model, page: page as number });

    expect(findAndCountAll).toHaveBeenCalledWith({ limit: 5, offset: 0 });
  });

  it('should cap the page size at maxOffset', async () => {
    rowsOf(1000);
    const service = await create({ maxOffset: 50 });

    const result = (await service.findAllPaginate({
      model,
      offset: 100000,
    })) as SimplePaginateResult<Model>;

    expect(findAndCountAll).toHaveBeenCalledWith({ limit: 50, offset: 0 });
    expect(result.offset).toEqual(50);
  });

  it('should handle an empty table and a page past the end', async () => {
    rowsOf(0);
    const service = await create({ showUrl: true });

    expect(
      await service.findAllPaginate({ model, page: 4, path: '/users' }),
    ).toEqual({
      page: 4,
      nextPage: null,
      prevPage: 3,
      offset: 5,
      totalItems: 0,
      itemCount: 0,
      totalPages: 0,
      items: [],
      nextUrl: null,
      prevUrl: '/users?page=3',
      firstUrl: '/users?page=1',
      lastUrl: '/users?page=1',
    });
  });

  it('should count groups when the query is grouped', async () => {
    findAndCountAll.mockResolvedValue({
      count: [{ count: 3 }, { count: 1 }],
      rows: [{}, {}],
    });
    const service = await create();

    expect(
      await service.findAllPaginate({ model }, { group: ['role'] }),
    ).toMatchObject({ totalItems: 2, totalPages: 1 });
  });

  it('should require the model', async () => {
    const service = await create();

    await expect(service.findAllPaginate({ page: 1 })).rejects.toThrow(
      'findAllPaginate() needs the model to paginate',
    );
  });
});
