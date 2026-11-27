import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { DEFAULT_PAGINATE_OPTIONS } from '../pagination.constants';

/**
 * Pagination query of a list endpoint: `?page=2&offset=10` ("offset" is the page size).
 *
 *   @Get()
 *   list(@Query() query: PaginateQueryDto, @Req() request: Request) {
 *     return this.pagination.findAllPaginate({ ...query, path: request.path, model: UserModel });
 *   }
 *
 * Validated by the global ValidationPipe (a 422 for bad values) and documented in Swagger. Extend it
 * for sorting or filters. The upper limit follows the default maxOffset; if PaginationModule is
 * configured with another maxOffset, extend this class and override `offset` with the matching @Max().
 */
export class PaginateQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    default: DEFAULT_PAGINATE_OPTIONS.defaultPage,
    description: 'Page number',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  public page?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: DEFAULT_PAGINATE_OPTIONS.maxOffset,
    default: DEFAULT_PAGINATE_OPTIONS.defaultOffset,
    description: 'Items per page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(DEFAULT_PAGINATE_OPTIONS.maxOffset)
  public offset?: number;
}
