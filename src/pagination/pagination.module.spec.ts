import {
  Controller,
  Get,
  INestApplication,
  Module,
  Query,
  Req,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  NestNodeApplication,
  NodeAdapter,
  NodeRequest as Request,
} from '@nestjs/platform-node';
import type { Model, ModelStatic } from 'sequelize';
import {
  PaginateModule,
  PaginateQuery,
  PaginateQueryDto,
  PaginateService,
  PaginationModule,
  PaginationService,
} from './index';
import type { PaginateQueryInterface } from './index';

const rows = Array.from({ length: 12 }, (_, index) => ({ id: index + 1 }));
const model = {
  findAndCountAll: ({ limit, offset }: { limit: number; offset: number }) =>
    Promise.resolve({
      count: rows.length,
      rows: rows.slice(offset, offset + limit),
    }),
} as unknown as ModelStatic<Model>;

// In another module: relies on PaginationModule being global
@Controller('users')
class UsersController {
  // The old name still resolves to PaginationService
  constructor(private readonly pagination: PaginateService) {}

  @Get()
  public list(@Query() query: PaginateQueryDto, @Req() request: Request) {
    return this.pagination.findAllPaginate({
      page: query.page,
      offset: query.offset,
      path: request.path,
      model,
    });
  }

  @Get('legacy')
  public legacy(@PaginateQuery('all') query: PaginateQueryInterface) {
    return this.pagination.findAllPaginate({ ...query, model });
  }
}

@Module({ controllers: [UsersController] })
class UsersModule {}

describe('PaginationModule', () => {
  let app: INestApplication;

  const start = async (paginationModule: unknown) => {
    const module = await Test.createTestingModule({
      imports: [paginationModule as never, UsersModule],
    }).compile();
    app = module.createNestApplication<NestNodeApplication>(new NodeAdapter());
    // as in main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        exceptionFactory: (errors) => new UnprocessableEntityException(errors),
      }),
    );
    await app.listen(0);
  };
  const get = async (path: string) => {
    const response = await fetch(`${await app.getUrl()}${path}`);
    return { status: response.status, body: await response.json() };
  };

  afterEach(async () => app?.close());

  it('should be the same classes under the old names', () => {
    expect(PaginateModule).toBe(PaginationModule);
    expect(PaginateService).toBe(PaginationService);
  });

  it('should paginate a list with the DTO, with links from the module url', async () => {
    await start(
      PaginationModule.forRoot({
        url: 'http://api.test',
        showUrl: true,
      }),
    );

    const { status, body } = await get('/users?page=2&offset=4');

    expect(status).toEqual(200);
    expect(body).toMatchObject({
      page: 2,
      offset: 4,
      totalItems: 12,
      itemCount: 4,
      totalPages: 3,
      nextUrl: 'http://api.test/users?page=3',
      prevUrl: 'http://api.test/users?page=1',
    });
    expect(body.items.map((item: { id: number }) => item.id)).toEqual([
      5, 6, 7, 8,
    ]);
  });

  it('should answer 422 for an invalid page with the DTO', async () => {
    await start(PaginationModule.forRoot());

    expect((await get('/users?page=0')).status).toEqual(422);
    expect((await get('/users?offset=500')).status).toEqual(422);
  });

  it('should keep working with the deprecated decorator', async () => {
    await start(
      PaginationModule.forRootAsync({
        useFactory: () => ({ showUrl: true }),
      }),
    );

    const { status, body } = await get('/users/legacy?page=2&offset=5');

    expect(status).toEqual(200);
    expect(body).toMatchObject({
      page: 2,
      itemCount: 5,
      nextUrl: '/users/legacy?page=3&offset=5',
    });
  });

  it('should not be global with isGlobal: false', async () => {
    await expect(
      start(PaginationModule.forRoot({ isGlobal: false })),
    ).rejects.toThrow(/PaginationService/);
  });
});
