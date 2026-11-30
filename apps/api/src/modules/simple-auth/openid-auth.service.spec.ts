// oxlint-disable typescript/unbound-method
import { mock } from 'vitest-mock-extended';

import { ActionLogWriter } from '../action-log/action-log.writer';
import { Clock } from '../framework/clock';
import { Db } from '../framework/database';

import { AuthUser } from './domain/auth-user';
import { OpenIdAuthenticationRequestFinder } from './infrastructure/finders/openid-authentication-request.finder';
import { AuthUserRepository } from './infrastructure/repositories/auth-user.repository';
import { OpenIdAuthService } from './openid-auth.service';
import { OpenId } from './openid/openid';

describe('OpenIdAuthService', () => {
  // the login route has no person yet: the log is told by the authentication, whatever the way of logging in
  it('tells the action log who logged in through OpenID', async () => {
    const users = mock<AuthUserRepository>();
    users.findByEmail.mockResolvedValue(
      AuthUser.from({ id: 'sophie', password: 'hashed', role: 'MEMBRE_COMMUN', status: 'ACTIVE' }),
    );
    const requests = mock<OpenIdAuthenticationRequestFinder>();
    requests.find.mockResolvedValue({ id: 'request-1' } as Awaited<ReturnType<typeof requests.find>>);
    const openId = mock<OpenId>();
    openId.for.mockReturnValue({
      authenticate: () => Promise.resolve({ email: 'sophie@example.fr' }),
    } as unknown as ReturnType<OpenId['for']>);
    const actionLog = mock<ActionLogWriter>();

    await new OpenIdAuthService(
      users,
      requests,
      openId,
      mock<Clock>({ now: () => new Date('2026-11-30T09:00:00Z') }),
      mock<Db>(),
      actionLog,
    ).login({ code: 'code', provider: 'pro-connect', state: 'state' });

    expect(actionLog.internalRecordLogin).toHaveBeenCalledExactlyOnceWith({ userId: 'sophie' });
  });
});
