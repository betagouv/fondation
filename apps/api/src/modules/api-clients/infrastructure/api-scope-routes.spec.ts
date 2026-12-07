import { Controller, Get, Put } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';

import { ApiScopeRoutes } from './api-scope-routes';
import { ApiScopeGuard, HasApiScope } from './api-scope.guard';

@Controller('/api/public/v1/')
class PublicController {
  @HasApiScope('applications:write')
  @Put('/attachments/:attachmentId')
  putAttachment(): void {}

  @HasApiScope('applications:write')
  @Put('applications/:applicationId')
  putApplication(): void {}

  @HasApiScope('applications:write')
  @Get('/applications/:applicationId')
  getApplication(): void {}

  @HasApiScope('magistrats:status')
  @Get('/magistrats/:magistratId/status')
  getStatus(): void {}

  @HasApiScope('calls-for-applications:read')
  @Get()
  getRoot(): void {}

  @Get('/unscoped')
  getUnscoped(): void {}
}

describe('ApiScopeRoutes', () => {
  let routes: ApiScopeRoutes;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PublicController],
      imports: [DiscoveryModule],
      providers: [ApiScopeRoutes],
    })
      .overrideGuard(ApiScopeGuard)
      .useValue({})
      .compile();
    routes = module.get(ApiScopeRoutes);
  });

  it('should list the routes a scope opens, by path then method, with their parameters as OpenAPI writes them', () => {
    expect(routes.of('applications:write')).toEqual([
      { method: 'GET', path: '/api/public/v1/applications/{applicationId}' },
      { method: 'PUT', path: '/api/public/v1/applications/{applicationId}' },
      { method: 'PUT', path: '/api/public/v1/attachments/{attachmentId}' },
    ]);
  });

  it('should write the route of a handler without path as its controller, without a trailing slash', () => {
    expect(routes.of('calls-for-applications:read')).toEqual([{ method: 'GET', path: '/api/public/v1' }]);
  });

  it('should open no route for a scope no handler carries', () => {
    expect(routes.of('magistrats:identification')).toEqual([]);
  });
});
