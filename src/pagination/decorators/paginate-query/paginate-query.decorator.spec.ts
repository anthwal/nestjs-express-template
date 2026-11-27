import { ExecutionContext } from '@nestjs/common';
import { paginateQuery } from './paginate-query.decorator';

describe('PaginateQuery', () => {
  const context = (originalUrl: string, query: Record<string, unknown>) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ originalUrl, query }) }),
    }) as unknown as ExecutionContext;

  it('should read the path, page and offset of the request', () => {
    expect(
      paginateQuery(
        undefined,
        context('/api/v1/users/7/posts?page=2&offset=10', {
          page: '2',
          offset: '10',
        }),
      ),
    ).toEqual({
      path: '/api/v1/users/7/posts',
      page: 2,
      offset: 10,
      showOffset: false,
    });
  });

  it('should keep the offset in links with "all"', () => {
    expect(paginateQuery('all', context('/users', {})).showOffset).toBe(true);
  });

  it.each([
    ['missing', undefined],
    ['zero', '0'],
    ['negative', '-3'],
    ['fractional', '1.5'],
    ['not a number', 'abc'],
    ['repeated (?page=1&page=2)', ['1', '2']],
    ['too large', '99999999999999999999'],
  ])('should give null for a %s page', (_, page) => {
    expect(paginateQuery(undefined, context('/users', { page })).page).toBe(
      null,
    );
  });
});
