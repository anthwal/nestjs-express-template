import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PaginateQueryDto } from './paginate-query.dto';

describe('PaginateQueryDto', () => {
  /** As the global ValidationPipe does: query strings in, transformed and validated */
  const check = async (query: Record<string, string>) => {
    const dto = plainToInstance(PaginateQueryDto, query);
    const errors = await validate(dto, { whitelist: true });
    return { dto, invalid: errors.map((error) => error.property) };
  };

  it('should accept an empty query', async () => {
    expect(await check({})).toEqual({ dto: {}, invalid: [] });
  });

  it('should turn page and offset into numbers', async () => {
    const { dto, invalid } = await check({ page: '2', offset: '10' });

    expect(invalid).toEqual([]);
    expect(dto).toEqual({ page: 2, offset: 10 });
  });

  it.each([
    ['page', '0'],
    ['page', '-1'],
    ['page', '1.5'],
    ['page', 'abc'],
    ['offset', '0'],
    ['offset', '101'],
  ])('should reject %s=%s', async (property, value) => {
    expect((await check({ [property]: value })).invalid).toEqual([property]);
  });
});
