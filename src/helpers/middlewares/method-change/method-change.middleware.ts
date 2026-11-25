import { Injectable, NestMiddleware } from '@nestjs/common';
// @nest12-rollback: import { Request } from 'express';
import { NodeRequest as Request } from '@nestjs/platform-node';

@Injectable()
export class MethodChangeMiddleware implements NestMiddleware {
  protected allowedMethods = ['put', 'get', 'delete', 'post', 'patch', 'head'];

  use(req: Request, res: any, next: () => void) {
    // @nest12-rollback: req.method is optional on the Node request (always set for server requests).
    // let overrideMethod = req.method;
    // if (typeof req.body === 'object') {
    //   overrideMethod =
    //     (req.body as never as { _method?: string | undefined })._method ||
    //     req.method;
    //
    //   if (!this.allowedMethods.includes(overrideMethod.toLowerCase())) {
    //     overrideMethod = req.method;
    //   }
    // }
    const requestMethod = req.method ?? '';
    let overrideMethod = requestMethod;
    if (typeof req.body === 'object') {
      overrideMethod =
        (req.body as never as { _method?: string | undefined })._method ||
        requestMethod;

      if (!this.allowedMethods.includes(overrideMethod.toLowerCase())) {
        overrideMethod = requestMethod;
      }
    }
    req.method = overrideMethod.toUpperCase();
    next();
  }
}
