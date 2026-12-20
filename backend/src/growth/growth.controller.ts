import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  AuthUserPayload,
  CurrentUser,
} from '../common/auth/current-user.decorator';
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import {
  AdminCommissionQueryDto,
  CreateAffiliateLinkDto,
  UpdateMlmLevelsDto,
  UpsertCategoryMlmRuleDto,
} from './dto/growth.dto';
import { GrowthService } from './growth.service';

@ApiTags('Growth — Affiliate, MLM & Cashback')
@Controller()
export class GrowthController {
  constructor(private readonly growthService: GrowthService) {}

  @ApiBearerAuth()
  @Get('affiliate/links')
  @ApiOperation({ summary: 'List current partner affiliate tracking links' })
  listLinks(@CurrentUser() user: AuthUserPayload) {
    return this.growthService.listMyAffiliateLinks(user.id);
  }

  @ApiBearerAuth()
  @Post('affiliate/links')
  @ApiOperation({ summary: 'Create a tracked affiliate deep link' })
  createLink(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: CreateAffiliateLinkDto,
  ) {
    return this.growthService.createAffiliateLink(user.id, dto);
  }

  @Public()
  @Post('affiliate/links/:shortCode/click')
  @ApiOperation({ summary: 'Record a public click on an affiliate tracking link' })
  recordClick(@Param('shortCode') shortCode: string) {
    return this.growthService.recordAffiliateClick(shortCode);
  }

  @ApiBearerAuth()
  @Get('growth/earnings')
  @ApiOperation({ summary: 'Get isolated per-program earnings summary (Affiliate / MLM / Cashback)' })
  getMyEarnings(@CurrentUser() user: AuthUserPayload) {
    return this.growthService.getMyEarningsSummary(user.id);
  }

  @ApiBearerAuth()
  @Get('growth/network')
  @ApiOperation({ summary: 'Get multi-tier Referral Program downline tree' })
  getMyNetwork(@CurrentUser() user: AuthUserPayload) {
    return this.growthService.getMyNetworkTree(user.id);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/commissions')
  @ApiOperation({ summary: 'Paginated commission ledger (Admin)' })
  listAdminCommissions(@Query() query: AdminCommissionQueryDto) {
    return this.growthService.listAdminCommissions(query);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Get('admin/mlm/levels')
  @ApiOperation({ summary: 'List global Referral Program tiers' })
  listMlmLevels() {
    return this.growthService.listMlmLevels();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Put('admin/mlm/levels')
  @ApiOperation({ summary: 'Replace global Referral Program tiers' })
  replaceMlmLevels(@Body() dto: UpdateMlmLevelsDto) {
    return this.growthService.replaceMlmLevels(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Get('admin/mlm/category-rules')
  @ApiOperation({ summary: 'List per-category and __wholesale__ Referral rules' })
  listCategoryRules() {
    return this.growthService.listCategoryMlmRules();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Put('admin/mlm/category-rules')
  @ApiOperation({ summary: 'Upsert a per-category or __wholesale__ Referral rule' })
  upsertCategoryRule(@Body() dto: UpsertCategoryMlmRuleDto) {
    return this.growthService.upsertCategoryMlmRule(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Delete('admin/mlm/category-rules/:id')
  @ApiOperation({ summary: 'Delete a per-category Referral rule' })
  deleteCategoryRule(@Param('id') id: string) {
    return this.growthService.deleteCategoryMlmRule(id);
  }
}
