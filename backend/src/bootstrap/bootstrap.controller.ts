import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthUserPayload,
  CurrentUser,
} from '../common/auth/current-user.decorator';
import { Public } from '../common/auth/public.decorator';
import { BootstrapService } from './bootstrap.service';

@ApiTags('Bootstrap')
@Controller('bootstrap')
export class BootstrapController {
  constructor(private readonly bootstrapService: BootstrapService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Hydrate frontend application state directly from PostgreSQL (role-scoped)',
  })
  getBootstrap(@CurrentUser() user?: AuthUserPayload) {
    return this.bootstrapService.getBootstrapState(user);
  }
}
