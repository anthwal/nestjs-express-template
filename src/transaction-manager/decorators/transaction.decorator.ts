import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Transaction } from 'sequelize';
// @nest12-rollback: import type { Request } from 'express';
import type { NodeRequest as Request } from '@nestjs/platform-node';

export const ReqTransaction = createParamDecorator(
  (_, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (req.scopeTransaction instanceof Transaction) {
      return req.scopeTransaction;
    }

    return null;
  },
);
