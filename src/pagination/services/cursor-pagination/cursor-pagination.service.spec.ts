import { Test, TestingModule } from '@nestjs/testing';
import { DataTypes, Op } from 'sequelize';
import type { Model, ModelStatic } from 'sequelize';
import { CursorPaginationService } from './cursor-pagination.service';
import { PAGINATE_OPTIONS } from '../../pagination.module-definition';
import { PaginateModuleOptions } from '../../interfaces/pagination.interface';
import { InvalidCursorException } from '../../exceptions/invalid-cursor.exception';

interface Row {
  id: string;
  created_at: Date;
  name?: string | null;
}

describe('CursorPaginationService', () => {
  const findAll = jest.fn();
  const model = {
    name: 'ItemModel',
    findAll,
    primaryKeyAttributes: ['id'],
    getAttributes: () => ({
      id: { type: new DataTypes.UUID() },
      created_at: { type: new DataTypes.DATE() },
      name: { type: new DataTypes.STRING() },
    }),
  } as unknown as ModelStatic<Model>;

  /** Rows id "01".."NN", one second apart */
  const rows = (from: number, to: number): Row[] =>
    Array.from({ length: to - from + 1 }, (_, index) => ({
      id: String(from + index).padStart(2, '0'),
      created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, from + index)),
    }));

  const decode = (cursor: string | null) =>
    JSON.parse(Buffer.from(cursor as string, 'base64url').toString('utf8'));

  const encode = (payload: unknown) =>
    Buffer.from(JSON.stringify(payload)).toString('base64url');

  const create = async (options: PaginateModuleOptions = {}) => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CursorPaginationService,
        { provide: PAGINATE_OPTIONS, useValue: options },
      ],
    }).compile();
    return module.get<CursorPaginationService>(CursorPaginationService);
  };

  beforeEach(() => findAll.mockReset());

  it('should read the first page by primary key, one row more than the limit', async () => {
    findAll.mockResolvedValue(rows(1, 6));
    const service = await create();

    const result = await service.findAllCursorPaginate({ model });

    expect(findAll).toHaveBeenCalledWith({
      where: undefined,
      order: [['id', 'ASC']],
      limit: 6,
      offset: undefined,
    });
    expect(result.items).toEqual(rows(1, 5));
    expect(result.meta).toEqual({
      limit: 5,
      itemCount: 5,
      hasNextPage: true,
      hasPrevPage: false,
      nextCursor: expect.any(String),
      prevCursor: null,
    });
    expect(decode(result.meta.nextCursor)).toEqual({
      o: 'id:ASC',
      d: 'n',
      v: ['05'],
    });
    expect(result).not.toHaveProperty('links');
  });

  it('should have no next page when the read returns limit rows or fewer', async () => {
    findAll.mockResolvedValue(rows(1, 3));
    const service = await create();

    const { meta } = await service.findAllCursorPaginate({ model });

    expect(meta).toEqual(
      expect.objectContaining({
        itemCount: 3,
        hasNextPage: false,
        nextCursor: null,
      }),
    );
  });

  it('should list latest first: primary key added in the same direction, rows before the cursor next', async () => {
    findAll.mockResolvedValue(rows(1, 6).reverse());
    const service = await create();
    const order: [string, 'ASC' | 'DESC'][] = [['created_at', 'DESC']];

    const first = await service.findAllCursorPaginate({ model, order });

    expect(findAll).toHaveBeenLastCalledWith(
      expect.objectContaining({
        order: [
          ['created_at', 'DESC'],
          ['id', 'DESC'],
        ],
      }),
    );
    expect(first.items.map((row) => (row as unknown as Row).id)).toEqual([
      '06',
      '05',
      '04',
      '03',
      '02',
    ]);

    findAll.mockResolvedValue(rows(1, 1));
    await service.findAllCursorPaginate({
      model,
      order,
      cursor: first.meta.nextCursor,
    });

    const last = rows(2, 2)[0];
    expect(findAll).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          [Op.or]: [
            { created_at: { [Op.lt]: last.created_at } },
            { created_at: last.created_at, id: { [Op.lt]: '02' } },
          ],
        },
        order: [
          ['created_at', 'DESC'],
          ['id', 'DESC'],
        ],
      }),
    );
  });

  it('should support mixed directions', async () => {
    findAll.mockResolvedValue([]);
    const service = await create();
    const cursor = encode({
      o: 'name:ASC,created_at:DESC,id:DESC',
      d: 'n',
      v: ['b', '2026-01-01T00:00:05.000Z', '05'],
    });

    await service.findAllCursorPaginate({
      model,
      cursor,
      order: [
        ['name', 'ASC'],
        ['created_at', 'DESC'],
      ],
    });

    const date = new Date('2026-01-01T00:00:05.000Z');
    expect(findAll.mock.calls[0][0].where).toEqual({
      [Op.or]: [
        { name: { [Op.gt]: 'b' } },
        { name: 'b', created_at: { [Op.lt]: date } },
        { name: 'b', created_at: date, id: { [Op.lt]: '05' } },
      ],
    });
  });

  it('should read backwards for a previous cursor and return the items in sort order', async () => {
    // Rows before "08" in reversed order: 07, 06, … (one more than the limit: there is a page before)
    findAll.mockResolvedValue(rows(2, 7).reverse());
    const service = await create();

    const result = await service.findAllCursorPaginate({
      model,
      cursor: encode({ o: 'id:ASC', d: 'p', v: ['08'] }),
    });

    expect(findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { [Op.or]: [{ id: { [Op.lt]: '08' } }] },
        order: [['id', 'DESC']],
        limit: 6,
      }),
    );
    expect(result.items).toEqual(rows(3, 7));
    expect(result.meta).toEqual(
      expect.objectContaining({ hasNextPage: true, hasPrevPage: true }),
    );
    expect(decode(result.meta.prevCursor).v).toEqual(['03']);
    expect(decode(result.meta.nextCursor).v).toEqual(['07']);
  });

  it('should have no previous page when reading backwards reaches the start', async () => {
    findAll.mockResolvedValue(rows(1, 2).reverse());
    const service = await create();

    const { items, meta } = await service.findAllCursorPaginate({
      model,
      cursor: encode({ o: 'id:ASC', d: 'p', v: ['03'] }),
    });

    expect(items).toEqual(rows(1, 2));
    expect(meta).toEqual(
      expect.objectContaining({
        hasPrevPage: false,
        prevCursor: null,
        hasNextPage: true,
      }),
    );
  });

  it('should treat a page reached with a next cursor as having a previous page', async () => {
    findAll.mockResolvedValue(rows(6, 8));
    const service = await create();

    const { meta } = await service.findAllCursorPaginate({
      model,
      cursor: encode({ o: 'id:ASC', d: 'n', v: ['05'] }),
    });

    expect(meta.hasPrevPage).toBe(true);
    expect(decode(meta.prevCursor)).toEqual({ o: 'id:ASC', d: 'p', v: ['06'] });
  });

  it('should keep the query where next to the cursor condition', async () => {
    findAll.mockResolvedValue([]);
    const service = await create();

    await service.findAllCursorPaginate(
      { model, cursor: encode({ o: 'id:ASC', d: 'n', v: ['05'] }) },
      { where: { name: 'x' }, attributes: ['id'] },
    );

    expect(findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        attributes: ['id'],
        where: {
          [Op.and]: [{ name: 'x' }, { [Op.or]: [{ id: { [Op.gt]: '05' } }] }],
        },
      }),
    );
  });

  it('should use the limit, capped at maxOffset, and module defaults', async () => {
    findAll.mockResolvedValue([]);
    const service = await create({ defaultOffset: 20, maxOffset: 50 });

    await service.findAllCursorPaginate({ model });
    await service.findAllCursorPaginate({ model, limit: 10 });
    await service.findAllCursorPaginate({ model, limit: 500 });
    await service.findAllCursorPaginate({ model, limit: 0 });

    expect(findAll.mock.calls.map(([options]) => options.limit)).toEqual([
      21, 11, 51, 21,
    ]);
  });

  it.each([
    ['not base64 JSON', 'not-a-cursor'],
    ['not an object', encode('text')],
    ['an unknown direction', encode({ o: 'id:ASC', d: 'x', v: ['05'] })],
    [
      'a value count other than the sort columns',
      encode({ o: 'id:ASC', d: 'n', v: ['05', '06'] }),
    ],
    ['an object value', encode({ o: 'id:ASC', d: 'n', v: [{ gt: '' }] })],
    ['a null value', encode({ o: 'id:ASC', d: 'n', v: [null] })],
  ])('should reject a cursor with %s', async (_, cursor) => {
    const service = await create();

    await expect(
      service.findAllCursorPaginate({ model, cursor }),
    ).rejects.toBeInstanceOf(InvalidCursorException);
    expect(findAll).not.toHaveBeenCalled();
  });

  it('should reject an invalid date in a cursor', async () => {
    const service = await create();
    const cursor = encode({
      o: 'created_at:DESC,id:DESC',
      d: 'n',
      v: ['yesterday-ish', '05'],
    });

    await expect(
      service.findAllCursorPaginate({
        model,
        cursor,
        order: [['created_at', 'DESC']],
      }),
    ).rejects.toBeInstanceOf(InvalidCursorException);
  });

  it('should reject a cursor issued for another sort order, as a validation error on "cursor"', async () => {
    const service = await create();
    const error = await service
      .findAllCursorPaginate({
        model,
        cursor: encode({ o: 'id:ASC', d: 'n', v: ['05'] }),
        order: [['created_at', 'DESC']],
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(InvalidCursorException);
    expect((error as InvalidCursorException).getResponse()).toEqual({
      statusCode: 422,
      error: 'The given data was invalid.',
      message: [
        expect.objectContaining({
          property: 'cursor',
          constraints: {
            isCursor: 'The cursor belongs to another sort order.',
          },
        }),
      ],
    });
  });

  it.each([
    [
      'an unknown sort column',
      { order: [['nope', 'ASC']] },
      /not an attribute/,
    ],
    ['an invalid direction', { order: [['name', 'asc']] }, /ASC or DESC/],
    [
      'a column listed twice',
      {
        order: [
          ['name', 'ASC'],
          ['name', 'DESC'],
        ],
      },
      /listed twice/,
    ],
  ])('should throw for %s', async (_, options, message) => {
    const service = await create();

    await expect(
      service.findAllCursorPaginate({ model, ...(options as object) }),
    ).rejects.toThrow(message);
  });

  it('should throw without a model, or with findOptions.order', async () => {
    const service = await create();

    await expect(service.findAllCursorPaginate({})).rejects.toThrow(
      'needs the model',
    );
    await expect(
      service.findAllCursorPaginate({ model }, { order: [['id', 'ASC']] }),
    ).rejects.toThrow('options.order');
  });

  it('should throw when a sort value is null or not selected', async () => {
    findAll.mockResolvedValue([{ id: '01', name: null }]);
    const service = await create();

    await expect(
      service.findAllCursorPaginate({
        model,
        limit: 1,
        cursor: encode({ o: 'name:ASC,id:ASC', d: 'n', v: ['a', '00'] }),
        order: [['name', 'ASC']],
      }),
    ).rejects.toThrow('null or not selected');
  });

  it('should read sort values of model instances with get()', async () => {
    findAll.mockResolvedValue(
      rows(1, 2).map((row) => ({ get: (key: keyof Row) => row[key] })),
    );
    const service = await create();

    const { meta } = await service.findAllCursorPaginate({
      model,
      limit: 1,
      order: [['created_at', 'DESC']],
    });

    expect(decode(meta.nextCursor).v).toEqual([
      '2026-01-01T00:00:01.000Z',
      '01',
    ]);
  });

  it('should accept its own next cursor for the following page', async () => {
    findAll.mockResolvedValue(rows(1, 6));
    const service = await create();
    const order: [string, 'ASC' | 'DESC'][] = [['created_at', 'ASC']];

    const first = await service.findAllCursorPaginate({ model, order });
    findAll.mockResolvedValue(rows(6, 7));
    const second = await service.findAllCursorPaginate({
      model,
      order,
      cursor: first.meta.nextCursor,
    });

    expect(second.items).toEqual(rows(6, 7));
    expect(second.meta.hasPrevPage).toBe(true);
  });

  it('should add relative links with showUrl, the limit with showLimit', async () => {
    findAll.mockResolvedValue(rows(6, 11));
    const service = await create();

    const { meta, links } = await service.findAllCursorPaginate({
      model,
      path: '/users',
      showUrl: true,
      showLimit: true,
      cursor: encode({ o: 'id:ASC', d: 'n', v: ['05'] }),
    });

    expect(links).toEqual({
      nextUrl: `/users?cursor=${meta.nextCursor}&limit=5`,
      prevUrl: `/users?cursor=${meta.prevCursor}&limit=5`,
      firstUrl: '/users?limit=5',
    });
  });

  it('should build absolute links from the module url and settings', async () => {
    findAll.mockResolvedValue(rows(1, 2));
    const service = await create({
      url: 'https://api.example.com',
      showUrl: true,
    });

    const { links } = await service.findAllCursorPaginate({
      model,
      path: '/users',
    });

    expect(links).toEqual({
      nextUrl: null,
      prevUrl: null,
      firstUrl: 'https://api.example.com/users',
    });
  });
});
