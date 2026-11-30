import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CursorPaginateQueryDto } from './cursor-paginate-query.dto';

describe('CursorPaginateQueryDto', () => {
  /** As the global ValidationPipe does: query strings in, transformed and validated */
  const check = async (query: Record<string, string>) => {
    const dto = plainToInstance(CursorPaginateQueryDto, query);
    const errors = await validate(dto, { whitelist: true });
    return { dto, invalid: errors.map((error) => error.property) };
  };

  it('should accept an empty query', async () => {
    expect(await check({})).toEqual({ dto: {}, invalid: [] });
  });

  it('should keep the cursor and turn the limit into a number', async () => {
    const { dto, invalid } = await check({
      cursor: 'eyJvIjoiaWQ6QVNDIn0',
      limit: '10',
    });

    expect(invalid).toEqual([]);
    expect(dto).toEqual({ cursor: 'eyJvIjoiaWQ6QVNDIn0', limit: 10 });
  });

  it.each([
    ['limit', '0'],
    ['limit', '101'],
    ['limit', '1.5'],
    ['limit', 'abc'],
    ['cursor', 'x'.repeat(2049)],
  ])('should reject %s=%s', async (property, value) => {
    expect((await check({ [property]: value })).invalid).toEqual([property]);
  });
});
