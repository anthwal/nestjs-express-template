import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
// @nest12-rollback: import { Request } from 'express';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { Session } from 'express-session';
import { RequestNegotiation } from '../../../helpers/utils/request-negotiation/request-negotiation';

@Injectable()
export class SessionMapPreviousUrlInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    // @nest12-rollback: request.url is optional on the Node request; originalUrl is always set by the adapter.
    // if (
    //   request.url.includes('api/v1') ||
    //   request.url.includes('oauth/token') ||
    //   request.url.includes('oauth/refresh')
    // ) {
    if (
      request.originalUrl.includes('api/v1') ||
      request.originalUrl.includes('oauth/token') ||
      request.originalUrl.includes('oauth/refresh')
    ) {
      return next.handle();
    }

    const session: Session & { _previous?: { url: string | null } } =
      request.session;
    session._previous = session._previous || { url: null };
    // @nest12-rollback: req.accepts()/req.xhr are Express-only; RequestNegotiation keeps their semantics.
    // if (
    //   request.method.toUpperCase() === 'GET' &&
    //   request.accepts(['html', 'text', 'json']) !== 'json' &&
    //   !request.xhr
    // ) {
    //   session._previous.url = request.url;
    // }
    if (
      request.method?.toUpperCase() === 'GET' &&
      RequestNegotiation.accepts(request, ['html', 'text', 'json']) !==
        'json' &&
      !RequestNegotiation.isXhr(request)
    ) {
      session._previous.url = request.originalUrl;
    }

    return next.handle();
  }
}
