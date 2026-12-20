import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  AuthUserPayload,
  CurrentUser,
} from '../common/auth/current-user.decorator';
import { Roles } from '../common/auth/roles.decorator';
import {
  AdminCreateCustomerDto,
  AdminCustomerQueryDto,
  AdminUpdateCustomerDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('Admin — Customers')
@ApiBearerAuth()
@Controller('admin/customers')
export class AdminCustomersController {
  constructor(private readonly usersService: UsersService) {}

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @Get()
  @ApiOperation({ summary: 'Paginated customer directory with upline info' })
  list(@Query() query: AdminCustomerQueryDto) {
    return this.usersService.listAdminCustomers(query);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @Get(':id')
  @ApiOperation({ summary: 'Get customer detail (sanitized)' })
  getOne(@Param('id') id: string) {
    return this.usersService.getAdminCustomerById(id);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @Post()
  @ApiOperation({ summary: 'Create a customer or staff account' })
  create(@Body() dto: AdminCreateCustomerDto) {
    return this.usersService.adminCreateCustomer(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @Patch(':id')
  @ApiOperation({ summary: 'Update customer (cycle-safe sponsor & super_admin protection)' })
  update(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUserPayload,
    @Body() dto: AdminUpdateCustomerDto,
  ) {
    return this.usersService.adminUpdateCustomer(id, actor.id, dto);
  }

  @Roles(UserRole.super_admin)
  @Delete(':id')
  @ApiOperation({ summary: 'Safely delete customer and re-link direct downlines to upline' })
  remove(@Param('id') id: string, @CurrentUser() actor: AuthUserPayload) {
    return this.usersService.adminDeleteCustomer(id, actor.id);
  }
}
