import { Injectable } from '@nestjs/common';
import { UserRepoService } from '../../../user/services/user-repo/user-repo.service';
import { UserModel } from '../../../databases/models/user.model';
import { HashEncryptService } from '../hash-encrypt/hash-encrypt.service';
import { Session, SessionData } from 'express-session';
import { JwtService } from '@nestjs/jwt';
import { AccessTokenRepoService } from '../oauth/access-token-repo/access-token-repo.service';
import { RefreshTokenRepoService } from '../oauth/refresh-token-repo/refresh-token-repo.service';
import { RefreshTokenModel } from '../../../databases/models/oauth/refresh-token.model';
import { LoggingDecorator } from '../../../common/decorators/logging.decorator';

@Injectable()
export class AuthService {
  constructor(
    private userRepo: UserRepoService,
    private hashEncryptService: HashEncryptService,
    private accessTokenRepo: AccessTokenRepoService,
    private jwtService: JwtService,
    private refreshTokenRepo: RefreshTokenRepoService,
  ) {}

  /**
   * Authenticate against user's password and email
   * @param email
   * @param password
   */
  @LoggingDecorator({
    messageBefore: 'Attempting to find user for credentials provided',
  })
  public async validateForPassword(
    email: string,
    password: string,
  ): Promise<UserModel | null> {
    const user = await this.userRepo.findByEmail(email);
    if (!user) {
      return null;
    }

    if (!user.password) {
      return null;
    }

    if (!(await this.hashEncryptService.checkHash(password, user.password))) {
      return null;
    }

    return user;
  }

  /**
   * Returns current logged in user detail by user id
   * @param userId
   */
  public getLoggedInUser(userId: string): Promise<UserModel | null> {
    // @nest12-rollback: change this to findOrFail if anything ahead fails unexpectedly
    return this.userRepo.find(userId);
  }

  /**
   * Map user to session to setup authenticated state
   * @param session
   * @param user
   */
  // @nest12-rollback: mapSessionWithUser(session, user) set session.auth, then regenerated and saved the
  // same object: regenerate() replaces request.session, so the login was saved under the old id and the
  // browser got a new, empty session.
  public mapSessionWithUser(
    request: { session: Session & Partial<SessionData> },
    user: UserModel,
  ): Promise<boolean> {
    return new Promise((res, rej) => {
      // A new session id on login (session fixation); the login goes into the new session
      request.session.regenerate((err) => {
        if (err) {
          rej(err);
          return;
        }

        request.session.auth = {
          isAuth: true,
          userId: user.id,
        };
        request.session.save((err) => {
          if (err) {
            rej(err);
            return;
          }
          res(true);
        });
      });
    });
  }

  /**
   * Finds user by token
   * @param bearerToken
   */
  public async findUserByToken(bearerToken: string): Promise<UserModel | null> {
    const decodedId: string = await this.jwtService.verifyAsync<any>(
      bearerToken,
      { algorithms: ['RS256'] },
    );

    const accessToken =
      await this.accessTokenRepo.findForActiveState(decodedId);
    if (accessToken === null) {
      return null;
    }

    if (accessToken.user_id === null) {
      return null;
    }

    return this.getLoggedInUser(accessToken.user_id);
  }

  /**
   * Find refresh token from encrypted token
   * @param token
   */
  public async findRefreshToken(
    token: string,
  ): Promise<RefreshTokenModel | null> {
    const decodedId: string = await this.jwtService.verifyAsync<any>(token, {
      algorithms: ['RS256'],
    });

    return this.refreshTokenRepo.find(decodedId);
  }
}
