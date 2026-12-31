import { Injectable } from '@nestjs/common';

import { ActionLogWriter } from '../action-log/action-log.writer';
import { Clock } from '../framework/clock';
import { Db } from '../framework/database';

import { AuthSession } from './domain/auth-session';
import { AuthUserNotAuthentifiable } from './domain/auth-user';
import { OpenIdAuthenticationRequestFinder } from './infrastructure/finders/openid-authentication-request.finder';
import { AuthUserRepository } from './infrastructure/repositories/auth-user.repository';
import { OpenId } from './openid/openid';
import { OpenIdProvider } from './openid/openid.provider';

@Injectable()
export class OpenIdAuthService {
  constructor(
    private readonly userRepository: AuthUserRepository,
    private readonly openIdRequestFinder: OpenIdAuthenticationRequestFinder,
    private readonly openId: OpenId,
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly actionLog: ActionLogWriter,
  ) {}

  async prepare(command: { provider: OpenIdProvider }): Promise<{ url: URL }> {
    const request = this.openId.for(command.provider).request();

    const { expiresAt, createdAt, nonce, challenge } = request.state;
    await this.db.tx.openIdRequest.create({
      data: {
        challenge: Uint8Array.from(challenge.toBuffer()),
        createdAt,
        expiresAt,
        id: request.id,
        nonce: Uint8Array.from(nonce),
        provider: request.provider,
      },
    });

    return { url: request.authorizationUrl };
  }

  async login(command: { code: string; state: string; provider: OpenIdProvider }): Promise<AuthSession> {
    const request = await this.openIdRequestFinder.find({
      provider: command.provider,
      state: command.state,
    });

    const { email } = await this.openId.for(command.provider).authenticate({
      code: command.code,
      request,
    });

    const user = await this.userRepository.findByEmail(email);
    if (!user) throw new AuthUserNotAuthentifiable();

    const session = await user.authenticate({
      now: this.clock.now(),
      request: { id: request.id, provider: command.provider },
      type: 'openid',
    });
    await this.userRepository.persist(user);
    await this.actionLog.internalRecordLogin({ userId: user.id });

    return session;
  }
}
