import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PaymentMethod, PayoutSource, UserRole } from '@prisma/client';
import {
  AuthUserPayload,
  CurrentUser,
} from '../common/auth/current-user.decorator';
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import {
  AdminPayoutQueryDto,
  PaymentWebhookDto,
  RequestPayoutDto,
  UpdatePaymentGatewayDto,
  UpdatePayoutStatusDto,
} from './dto/finance.dto';
import { FinanceService } from './finance.service';

@ApiTags('Finance — Wallet, Payouts & Payments')
@Controller()
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @ApiBearerAuth()
  @Get('wallet/transactions')
  @ApiOperation({ summary: 'Paginated wallet ledger for current user' })
  listMyTransactions(
    @CurrentUser() user: AuthUserPayload,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.financeService.listMyWalletTransactions(
      user.id,
      page ? Number(page) : 1,
      pageSize ? Number(pageSize) : 25,
    );
  }

  @ApiBearerAuth()
  @Get('payouts/me')
  @ApiOperation({ summary: 'List current user payout requests (filterable by program source)' })
  listMyPayouts(
    @CurrentUser() user: AuthUserPayload,
    @Query('source') source?: PayoutSource,
  ) {
    return this.financeService.listMyPayouts(user.id, source);
  }

  @ApiBearerAuth()
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @Post('payouts')
  @ApiOperation({ summary: 'Submit strictly isolated per-program payout request' })
  requestPayout(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: RequestPayoutDto,
  ) {
    return this.financeService.requestPayout(user.id, dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/payouts')
  @ApiOperation({ summary: 'Paginated admin payout requests' })
  listAdminPayouts(@Query() query: AdminPayoutQueryDto) {
    return this.financeService.listAdminPayouts(query);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/payouts/:id/status')
  @ApiOperation({ summary: 'Approve, pay, or decline payout (decline restores exact bucket)' })
  updatePayoutStatus(
    @Param('id') id: string,
    @Body() dto: UpdatePayoutStatusDto,
  ) {
    return this.financeService.updateAdminPayoutStatus(id, dto);
  }

  @Public()
  @Get('payment-gateways')
  @ApiOperation({ summary: 'List enabled storefront payment gateways' })
  listPublicGateways() {
    return this.financeService.listPublicPaymentGateways();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Get('admin/payment-gateways')
  @ApiOperation({ summary: 'List all payment gateways (Admin)' })
  listAdminGateways() {
    return this.financeService.listAdminPaymentGateways();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/payment-gateways/:id')
  @ApiOperation({ summary: 'Update payment gateway settings (Admin)' })
  updateGateway(
    @Param('id') id: PaymentMethod,
    @Body() dto: UpdatePaymentGatewayDto,
  ) {
    return this.financeService.updateAdminPaymentGateway(id, dto);
  }

  @Public()
  @Post('payments/webhooks/:provider')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Signed payment webhook (PayPal / YouCan Pay)' })
  handleWebhook(
    @Param('provider') provider: string,
    @Headers('x-webhook-signature') signature: string | undefined,
    @Body() dto: PaymentWebhookDto,
  ) {
    return this.financeService.handlePaymentWebhook(provider, signature, dto);
  }
}
