import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
// @nest12-rollback: import { Request, Response } from 'express';
import {
  NodeRequest as Request,
  NodeResponse as Response,
} from '@nestjs/platform-node';
import { IntendManagerService } from '../../services/intend-manager/intend-manager.service';
import { RequestNegotiation } from '../../../helpers/utils/request-negotiation/request-negotiation';

@Catch(UnauthorizedException)
export class RedirectFromLoginFilter implements ExceptionFilter {
  constructor(private intendManager: IntendManagerService) {}

  protected loginRoute = '/';

  catch(exception: UnauthorizedException, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request>();

    // @nest12-rollback: req.accepts()/req.xhr are Express-only; RequestNegotiation keeps their semantics.
    // if (request.xhr || request.accepts(['html', 'text', 'json']) === 'json') {
    if (
      RequestNegotiation.isXhr(request) ||
      RequestNegotiation.accepts(request, ['html', 'text', 'json']) === 'json'
    ) {
      response.status(HttpStatus.UNAUTHORIZED).json({
        errors: { error: [exception.message] },
        message: exception.message,
      });
      return;
    }

    let intendUrl = null;
    // @nest12-rollback: method/url are optional on the Node request; originalUrl is always set by the adapter.
    // if (request.method.toUpperCase() === 'GET') {
    //   intendUrl = request.url;
    // }
    if (request.method?.toUpperCase() === 'GET') {
      intendUrl = request.originalUrl;
    }

    this.intendManager.setUrl(request, intendUrl);

    request.session.save(() => {
      response.redirect(this.loginRoute);
    });
  }
}
