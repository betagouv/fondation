import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiBasicAuth, ApiBody, ApiConsumes, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  type CookieOptions,
  type Request as ExpressRequest,
  type Response as ExpressResponse,
} from 'express';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { accountOfRoute, impersonatedAccount, LogAction, ownAccount } from '../action-log';

import { AuthSession } from './domain/auth-session';
import { AuthExceptionFilter } from './infrastructure/auth.filter';
import { ChangePasswordDto, CreatedImpersonationDto, LoginDto } from './infrastructure/dto/auth.dto';
import { DetailedUserResponseDto } from './infrastructure/queries/details-user.query';
import { AuthedUser, HasRole } from './simple-auth.decorator';
import { SimpleAuthService } from './simple-auth.service';

@ApiTags('Auth')
@UseInterceptors(AuthExceptionFilter)
@Controller('/api/auth/v2')
export class SimpleAuthController {
  private static readonly COOKIE_OPTIONS: CookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: true,
    signed: true,
  };
  private static readonly KNOWN_BROWSER_COOKIE = 'knownBrowser';

  constructor(private readonly auth: SimpleAuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @ApiConsumes('application/json', 'application/x-www-form-urlencoded')
  @ApiBody({ required: false, type: LoginDto })
  @ApiBasicAuth()
  @ApiResponse({
    headers: {
      'Set-Cookie': {
        description: 'The session, and the known browser: a cookie kept for a year, logout included',
        example: 'sessionId=f256088e-e97a-4b56-919a-20af8329421a',
      },
    },
    status: HttpStatus.NO_CONTENT,
  })
  async login(
    @Body() body: LoginDto | undefined,
    @Req() req: ExpressRequest,
    @Res() res: ExpressResponse,
  ): Promise<void> {
    const authorization = req.get('authorization');
    if (/^basic/i.test(authorization || '')) {
      // Only the user-id cannot contain a colon (RFC 7617): the password keeps everything after the first one
      const [, email, password] =
        /^([^:]*):(.*)$/s.exec(
          Buffer.from((authorization ?? '').split(' ').slice(1).join(' ').trim(), 'base64').toString(),
        ) ?? [];
      const credentials = LoginDto.schema.safeParse({ email, password });
      if (!credentials.success) throw new BadRequestException();
      body = credentials.data;
    } else if (!body) {
      throw new BadRequestException();
    }

    const { knownBrowser, session } = await this.auth.login({
      ...body,
      ip: req.ip ?? 'unknown',
      knownBrowserCookie: req.cookies?.[SimpleAuthController.KNOWN_BROWSER_COOKIE],
    });
    // Signed by the domain, with the address: the signature of cookie-parser would not bind it to the address.
    // Kept on logout, so that the browser stays known
    res.cookie(SimpleAuthController.KNOWN_BROWSER_COOKIE, knownBrowser.cookie, {
      ...SimpleAuthController.COOKIE_OPTIONS,
      expires: knownBrowser.expiresAt,
      signed: false,
    });
    this.decorateResponse(res, session).end();
  }

  @Get('introspect')
  @HasRole()
  @ZodResponse({ status: HttpStatus.OK, type: DetailedUserResponseDto })
  introspectSession(
    @AuthedUser() user: { id: string; impersonation?: { id: string } },
  ): Promise<DetailedUserResponseDto> {
    return this.auth.detailsUser({
      impersonationId: user.impersonation?.id,
      userId: user.id,
    });
  }

  @Put('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @HasRole()
  @UsePipes(ZodValidationPipe)
  @LogAction('PASSWORD_CHANGED', ownAccount)
  changePassword(
    @AuthedUser() user: { id: string; impersonation?: { id: string }; sessionId: string },
    @Body() body: ChangePasswordDto,
  ): Promise<void> {
    return this.auth.changePassword({
      ...body,
      isImpersonated: !!user.impersonation,
      sessionId: user.sessionId,
      userId: user.id,
    });
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @HasRole()
  // a session that expires, or that the client drops after a 401, is no action
  @LogAction('LOGGED_OUT', ownAccount)
  @LogAction('IMPERSONATION_ENDED', impersonatedAccount)
  async logout(
    @AuthedUser()
    user: {
      id: string;
      impersonation?: { id: string; impersonatorId: string };
      sessionId: string;
    },
    // passed through, so that Nest answers once the action log has its line
    @Res({ passthrough: true }) response: ExpressResponse,
  ): Promise<void> {
    if (!user.sessionId && !user.impersonation) {
      throw new NotFoundException();
    }

    const { id: userId, impersonation, sessionId } = user;

    if (impersonation) {
      const { id: impersonationId, impersonatorId: userId } = impersonation;
      await this.auth.unImpersonate({
        impersonationId,
        userId,
      });
      return;
    }

    await this.auth.unAuthenticate({ sessionId, userId });
    this.unDecorateResponse(response);
  }

  @Post('users/:userId/impersonations')
  @HasRole('ADMIN')
  @ZodResponse({ status: HttpStatus.CREATED, type: CreatedImpersonationDto })
  @LogAction('IMPERSONATION_STARTED', accountOfRoute)
  async impersonate(
    @Param('userId') targetUserId: string,
    @AuthedUser() user: { id: string; sessionId: string },
  ): Promise<CreatedImpersonationDto> {
    const impersonation = await this.auth.impersonate({
      authSessionId: user.sessionId,
      targetUserId,
      userId: user.id,
    });

    return { id: impersonation.id };
  }

  private decorateResponse(res: ExpressResponse, session: AuthSession): ExpressResponse {
    return res.cookie('sessionId', session.id, {
      ...SimpleAuthController.COOKIE_OPTIONS,
      expires: session.expiresAt,
    });
  }

  private unDecorateResponse(res: ExpressResponse): ExpressResponse {
    return res.clearCookie('sessionId', SimpleAuthController.COOKIE_OPTIONS);
  }
}
