import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DEFAULT_PAGINATE_OPTIONS } from '../pagination.constants';

/**
 * Cursor pagination query of a list endpoint: `?cursor=<nextCursor or prevCursor>&limit=10`.
 *
 *   @Get()
 *   list(@Query() query: CursorPaginateQueryDto, @Req() request: Request) {
 *     return this.cursorPagination.findAllCursorPaginate({
 *       ...query,
 *       model: UserModel,
 *       order: [['created_at', 'DESC']],
 *       path: new URL(request.originalUrl, 'http://localhost').pathname,
 *     });
 *   }
 *
 * The cursor's content is checked by CursorPaginationService (InvalidCursorException, also a 422).
 * The upper limit follows the default maxOffset; if PaginationModule is configured with another
 * maxOffset, extend this class and override `limit` with the matching @Max().
 */
export class CursorPaginateQueryDto {
  @ApiPropertyOptional({
    maxLength: 2048,
    description:
      'nextCursor or prevCursor of the previous result; leave out for the first page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  public cursor?: string;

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
  public limit?: number;
}
