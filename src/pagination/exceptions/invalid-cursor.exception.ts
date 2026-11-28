import { UnprocessableEntityException } from '@nestjs/common';
import { ValidationError } from 'class-validator';

/**
 * A `cursor` query value that cannot be used: not one this API issued, altered, or issued for another
 * sort order. Built like the global ValidationPipe's errors, so ErrorValidationFormatFilter answers it
 * the same way: 422 `{ errors: { cursor: [message] } }` for JSON, flash + redirect back for pages.
 */
export class InvalidCursorException extends UnprocessableEntityException {
  constructor(message = 'The cursor is invalid.') {
    const error = Object.assign(new ValidationError(), {
      property: 'cursor',
      constraints: { isCursor: message },
      children: [],
    });
    super([error], 'The given data was invalid.');
  }
}
