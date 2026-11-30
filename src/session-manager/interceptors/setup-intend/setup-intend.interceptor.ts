import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, of, switchMap } from 'rxjs';
import { IntendManagerService } from '../../services/intend-manager/intend-manager.service';
// @nest12-rollback: import { Request } from 'express';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { map } from 'rxjs/operators';

@Injectable()
export class SetupIntendInterceptor implements NestInterceptor {
  constructor(private intendManager: IntendManagerService) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    return of(true)
      .pipe(
        map(() => {
          // @nest12-rollback: request.url is optional on the Node request; originalUrl is always set by the adapter.
          // if (
          //   request.url.includes('api/v') ||
          //   request.url.includes('oauth/login') ||
          //   request.url.includes('oauth/refresh')
          // ) {
          // @nest12-rollback: oauth/token was not skipped (each token call wrote the session)
          if (
            request.originalUrl.includes('api/v') ||
            request.originalUrl.includes('oauth/login') ||
            request.originalUrl.includes('oauth/token') ||
            request.originalUrl.includes('oauth/refresh')
          ) {
            return true;
          }

          this.intendManager.setupIntend(
            context.switchToHttp().getRequest<Request>(),
          );
          return true;
        }),
      )
      .pipe(switchMap(() => next.handle()));
  }
}
