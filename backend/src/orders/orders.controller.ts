import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import {
  AuthUserPayload,
  CurrentUser,
} from '../common/auth/current-user.decorator';
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import {
  AddOrderNoteDto,
  AdminEditOrderDto,
  AdminOrderQueryDto,
  PlaceOrderDto,
  UpdateOrderStatusDto,
} from './dto/orders.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders & Checkout')
@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @Post('orders')
  @ApiOperation({
    summary: 'Place retail or wholesale order (atomic stock lock + combined wallet waterfall)',
  })
  placeOrder(
    @Body() dto: PlaceOrderDto,
    @CurrentUser() user?: AuthUserPayload,
  ) {
    return this.ordersService.placeOrder(dto, user);
  }

  @ApiBearerAuth()
  @Get('orders/me')
  @ApiOperation({ summary: 'List current customer orders' })
  listMine(@CurrentUser() user: AuthUserPayload) {
    return this.ordersService.listMyOrders(user.id);
  }

  @ApiBearerAuth()
  @Get('orders/me/:id')
  @ApiOperation({ summary: 'Get single order belonging to current customer' })
  getMine(@CurrentUser() user: AuthUserPayload, @Param('id') id: string) {
    return this.ordersService.getMyOrderById(user.id, id);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/orders')
  @ApiOperation({ summary: 'Paginated admin order listing' })
  listAdmin(@Query() query: AdminOrderQueryDto) {
    return this.ordersService.listAdminOrders(query);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/orders/:id')
  @ApiOperation({ summary: 'Get full admin order detail' })
  getAdminOne(@Param('id') id: string) {
    return this.ordersService.getAdminOrderById(id);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Post('admin/orders/:id/notes')
  @ApiOperation({ summary: 'Append a timeline note to an order' })
  addNote(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUserPayload,
    @Body() dto: AddOrderNoteDto,
  ) {
    return this.ordersService.addOrderNote(id, actor.email, dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/orders/:id')
  @ApiOperation({ summary: 'Edit order items/totals with automatic stock delta reconciliation' })
  editOrder(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUserPayload,
    @Body() dto: AdminEditOrderDto,
  ) {
    return this.ordersService.adminEditOrder(id, actor.email, dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/orders/:id/status')
  @ApiOperation({ summary: 'Update order status (restores stock & wallet buckets once on cancel/refund)' })
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUserPayload,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateOrderStatus(id, actor.email, dto);
  }
}
