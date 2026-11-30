import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
// @nest12-rollback: import { Request } from 'express';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { UserModel } from '../../../databases/models/user.model';
// @nest12-rollback: import { randomUUID } from 'node:crypto';
import { randomUUIDv7 } from 'node:crypto';

@Injectable()
export class ContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();

    request.body = (request.body as Record<string, any>) ?? {};
    (request.body as Record<string, any>).__CONTEXT = {
      params: request.params,
      query: request.query,
      user: request.user ? (request.user as UserModel).id : null,
      // @nest12-rollback: id: randomUUID(),
      id: randomUUIDv7(),
    };

    return next.handle();
  }
}
