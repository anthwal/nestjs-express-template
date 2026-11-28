import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { from, Observable, switchMap } from 'rxjs';
// @nest12-rollback: import { Request, Response } from 'express';
import {
  NodeRequest as Request,
  NodeResponse as Response,
} from '@nestjs/platform-node';
import { HashEncryptService } from '../../services/hash-encrypt/hash-encrypt.service';
import { map } from 'rxjs/operators';
import { AuthorizationDto } from '../../dtos/authorization.dto';

@Injectable()
export class AppendFormActionHeaderInterceptor implements NestInterceptor {
  constructor(protected hashEncrypt: HashEncryptService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const response = context.switchToHttp().getResponse<Response>();
    const request = context.switchToHttp().getRequest<Request>();

    const contentSecurityHeader =
      response.getHeader('content-security-policy') ?? '';

    return from(
      this.hashEncrypt.decrypt(
        // CheckShowPasswordGuard runs first and requires passwordContent
        (request.session.passwordContent as { token: string }).token,
      ),
    )
      .pipe(map((serializedToken) => JSON.parse(serializedToken)))
      .pipe(
        map((authorizationDto: AuthorizationDto) => {
          // @nest12-rollback: console.log(authorizationDto); (printed the decrypted grant details on every password page)
          response.setHeader(
            'content-security-policy',
            contentSecurityHeader
              .toString()
              .replace(
                `form-action 'self'`,
                `form-action 'self' ${authorizationDto.redirect_url}`,
              ),
          );
          return true;
        }),
      )
      .pipe(switchMap(() => next.handle()));
  }
}
