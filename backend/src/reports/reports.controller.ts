import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/auth/roles.decorator';
import { ReportsService } from './reports.service';

@ApiTags('Admin — Reports & Analytics')
@ApiBearerAuth()
@Controller('admin/reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @Get('overview')
  @ApiOperation({ summary: 'SQL-aggregated revenue, order status, commission & payout liability report' })
  getOverview() {
    return this.reportsService.getOverviewReport();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @Get('db-counts')
  @ApiOperation({ summary: 'Live PostgreSQL row counts across all 24 tables (for Dev Space)' })
  getDbCounts() {
    return this.reportsService.getLiveDatabaseCounts();
  }
}
