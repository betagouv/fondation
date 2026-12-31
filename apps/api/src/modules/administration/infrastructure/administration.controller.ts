import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { accountOfRoute, createdAccount, LogAction } from '../../action-log';
import { ApiPaginated, Pagination, QueryPagination } from '../../framework/pagination';
import { AuthedUser, HasRole } from '../../simple-auth';
import { AdministrationService } from '../administration.service';

import { AdministrationErrorMapper } from './administration.filter';
import {
  CreatedUserDto,
  CreateUserDto,
  ListAdminUserRolesQueryDto,
  ListedAdminUserRolesDto,
  ListUsersQueryDto,
  UpdateUserTitreDto,
  UpdateUserEmailDto,
  UpdateUserNameDto,
  UpdateUserPasswordDto,
  UpdateUserTitreDeDeportDto,
  UpdateUserRoleDto,
} from './dto/administration.dto';
import { DetailedAdminUserDto } from './queries/details-user.query';
import { ListedFonctionsAuCsmAttribueesDto } from './queries/list-fonctions-au-csm-attribuees.query';
import { PaginatedAdminUserListItemDto } from './queries/list-users.query';

@Controller('/api/administration/v1')
@UseInterceptors(AdministrationErrorMapper)
export class AdministrationController {
  constructor(private readonly administration: AdministrationService) {}

  @HasRole('ADMIN')
  @Get('/users')
  @ApiPaginated()
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.OK, type: PaginatedAdminUserListItemDto })
  listUsers(
    @QueryPagination() pagination: Pagination,
    @Query() query: ListUsersQueryDto,
  ): Promise<PaginatedAdminUserListItemDto> {
    return this.administration.listUsers({
      pagination,
      roles: query.roles,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
      statuses: query.statuses,
    });
  }

  @HasRole('ADMIN')
  @Post('/users')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.CREATED, type: CreatedUserDto })
  @LogAction('ACCOUNT_CREATED', createdAccount)
  createUser(@AuthedUser() actor: { id: string }, @Body() body: CreateUserDto): Promise<CreatedUserDto> {
    return this.administration.createUser({ ...body, actorId: actor.id });
  }

  @HasRole('ADMIN')
  @Get('/users/:userId')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedAdminUserDto })
  detailsUser(
    @AuthedUser() actor: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<DetailedAdminUserDto> {
    return this.administration.detailsUser({ actorId: actor.id, userId });
  }

  @HasRole('ADMIN')
  @Get('/roles')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.OK, type: ListedAdminUserRolesDto })
  listRoles(@Query() query: ListAdminUserRolesQueryDto): ListedAdminUserRolesDto {
    return this.administration.listRoles(query);
  }

  @HasRole('ADMIN')
  @Get('/fonctions-au-csm-attribuees')
  @ZodResponse({ status: HttpStatus.OK, type: ListedFonctionsAuCsmAttribueesDto })
  listFonctionsAuCsmAttribuees(): Promise<ListedFonctionsAuCsmAttribueesDto> {
    return this.administration.listFonctionsAuCsmAttribuees();
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/name')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  updateName(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { firstName, lastName }: UpdateUserNameDto,
  ): Promise<void> {
    return this.administration.updateName({ firstName, lastName, userId });
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('EMAIL_CHANGED', accountOfRoute)
  updateEmail(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { email }: UpdateUserEmailDto,
  ): Promise<void> {
    return this.administration.updateEmail({ email, userId });
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('PASSWORD_CHANGED', accountOfRoute)
  updatePassword(
    @AuthedUser() actor: { sessionId: string },
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { password }: UpdateUserPasswordDto,
  ): Promise<void> {
    return this.administration.updatePassword({ actorSessionId: actor.sessionId, password, userId });
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/role')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('ROLE_CHANGED', accountOfRoute)
  updateRole(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { role }: UpdateUserRoleDto,
  ): Promise<void> {
    return this.administration.updateRole({ role, userId });
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/titre')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  updateTitre(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { titre }: UpdateUserTitreDto,
  ): Promise<void> {
    return this.administration.updateTitre({ titre, userId });
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/titre-de-deport')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  updateTitreDeDeport(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { titreDeDeport }: UpdateUserTitreDeDeportDto,
  ): Promise<void> {
    return this.administration.updateTitreDeDeport({ titreDeDeport, userId });
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/promotion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('ADMIN_RIGHT_GRANTED', accountOfRoute)
  promoteToAdmin(
    @AuthedUser() actor: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.administration.promoteToAdmin({ actorId: actor.id, userId });
  }

  @HasRole('ADMIN')
  @Delete('/users/:userId/promotion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('ADMIN_RIGHT_REVOKED', accountOfRoute)
  demoteFromAdmin(
    @AuthedUser() actor: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.administration.demoteFromAdmin({ actorId: actor.id, userId });
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/technical-account')
  @HttpCode(HttpStatus.NO_CONTENT)
  markTechnicalAccount(
    @AuthedUser() actor: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.administration.updateTechnicalAccount({ actorId: actor.id, isTechnical: true, userId });
  }

  @HasRole('ADMIN')
  @Delete('/users/:userId/technical-account')
  @HttpCode(HttpStatus.NO_CONTENT)
  unmarkTechnicalAccount(
    @AuthedUser() actor: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.administration.updateTechnicalAccount({ actorId: actor.id, isTechnical: false, userId });
  }

  @HasRole('ADMIN')
  @Put('/users/:userId/deactivation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('ACCOUNT_DEACTIVATED', accountOfRoute)
  deactivate(
    @AuthedUser() actor: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.administration.deactivate({ actorId: actor.id, userId });
  }

  @HasRole('ADMIN')
  @Delete('/users/:userId/deactivation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('ACCOUNT_REACTIVATED', accountOfRoute)
  reactivate(
    @AuthedUser() actor: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.administration.reactivate({ actorId: actor.id, userId });
  }
}
