import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  UnprocessableEntityException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
// @nest12-rollback: import { Request, Response } from 'express';
import {
  NodeRequest as Request,
  NodeResponse as Response,
} from '@nestjs/platform-node';
import { ValidationError } from 'class-validator';
import {
  SESSION_VALIDATION_ERROR_KEY,
  SESSION_VALIDATION_INPUTS,
} from '../../../session-manager/constants';
import { ValidationErrorsFormat } from '../../../interfaces/validation-errors-format';
import { RequestNegotiation } from '../../utils/request-negotiation/request-negotiation';
import { FlashService } from '../../../session-manager/services/flash/flash.service';

interface DefaultValidationError {
  statusCode: number;
  error: string;
  message: ValidationError[];
}

@Catch(UnprocessableEntityException)
export class ErrorValidationFormatFilter implements ExceptionFilter {
  /**
   * Inputs never flashed back to the form: the session store would hold them in plain text
   */
  protected dontFlash = [
    'password',
    'password_confirmation',
    'current_password',
  ];

  // @nest12-rollback: constructor(private readonly flash: FlashService) {}
  constructor(
    private readonly flash: FlashService,
    private readonly adapterHost: HttpAdapterHost,
  ) {}

  // @nest12-rollback: catch(exception: UnprocessableEntityException, host: ArgumentsHost) {
  async catch(
    exception: UnprocessableEntityException,
    host: ArgumentsHost,
  ): Promise<void> {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request>();
    const errorResponse: DefaultValidationError =
      exception.getResponse() as DefaultValidationError;

    const errors = this.formattedErrors(errorResponse.message);

    // @nest12-rollback: req.accepts() is Express-only; RequestNegotiation keeps its semantics.
    // if (request.accepts(['html', 'text', 'json']) === 'json') {
    if (
      RequestNegotiation.accepts(request, ['html', 'text', 'json']) === 'json'
    ) {
      response.status(exception.getStatus()).json({
        errors,
        message: errorResponse.error,
      });
      return;
    }

    // Redirecting back suits form submissions only. A page GET has no form to return to, and its
    // "previous url" is the same invalid url (SessionMapPreviousUrlInterceptor runs before validation),
    // so redirecting would loop.
    if (['GET', 'HEAD'].includes(request.method?.toUpperCase() ?? '')) {
      const { httpAdapter } = this.adapterHost;
      httpAdapter.status(response, exception.getStatus());
      await httpAdapter.render(response, 'errors/invalid-request', {
        errors: Object.values(errors).flat(),
      });
      return;
    }
    // @nest12-rollback: connect-flash; the whole body (passwords included) was flashed as old inputs
    // request.flash(SESSION_VALIDATION_ERROR_KEY);
    // request.flash(SESSION_VALIDATION_INPUTS);
    // request.flash(SESSION_VALIDATION_ERROR_KEY, JSON.stringify(errors));
    // request.flash(SESSION_VALIDATION_INPUTS, JSON.stringify(request.body));
    this.flash.pull(request, SESSION_VALIDATION_ERROR_KEY);
    this.flash.pull(request, SESSION_VALIDATION_INPUTS);
    this.flash.add(
      request,
      SESSION_VALIDATION_ERROR_KEY,
      JSON.stringify(errors),
    );
    this.flash.add(
      request,
      SESSION_VALIDATION_INPUTS,
      JSON.stringify(this.flashableInputs(request.body)),
    );
    const sessionPreviousUrl =
      (request.session as never as { _previous?: { url?: string } })._previous
        ?.url || '/';
    // @nest12-rollback: const previousUrl = request.header('referrer') || sessionPreviousUrl;
    // Node header values are typed string | string[]; Referer is a single-value header.
    const referrer = request.header('referrer');
    const previousUrl =
      (typeof referrer === 'string' && referrer) || sessionPreviousUrl;
    request.session.save(() => {
      response.redirect(previousUrl);
    });
  }

  /**
   * The submitted inputs, without the ones listed in dontFlash
   * @param body
   */
  public flashableInputs(body: unknown): unknown {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return body;
    }

    return Object.fromEntries(
      Object.entries(body).filter(([key]) => !this.dontFlash.includes(key)),
    );
  }

  /**
   * Returns errors formatted to specification
   * @param errors
   * @param propertyPrefix
   */
  public formattedErrors(
    errors: ValidationError[],
    propertyPrefix = '',
  ): ValidationErrorsFormat {
    let formattedErrors: ValidationErrorsFormat = {};

    for (const error of errors) {
      formattedErrors[`${propertyPrefix}${error.property}`] = [];
      for (const constraintKey of Object.keys(error.constraints || [])) {
        formattedErrors[`${propertyPrefix}${error.property}`].push(
          (error.constraints as never as { [key: string]: unknown })[
            constraintKey
          ] as never,
        );
      }

      if ((error?.children || []).length > 0) {
        formattedErrors = {
          ...this.formattedErrors(
            error.children as never,
            `${propertyPrefix}${error.property}.`,
          ),
          ...formattedErrors,
        };
      }
    }

    const finalFormattedErrors: { [key: string]: string[] } = {};
    for (const errorKey of Object.keys(formattedErrors)) {
      if (!Object.prototype.hasOwnProperty.call(formattedErrors, errorKey)) {
        continue;
      }

      if (formattedErrors[errorKey].length > 0) {
        finalFormattedErrors[errorKey] = formattedErrors[errorKey];
      }
    }

    return finalFormattedErrors;
  }
}
