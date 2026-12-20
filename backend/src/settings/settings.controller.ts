import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma, UserRole } from '@prisma/client';
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateStoreSettingsDto } from './dto/settings.dto';

@ApiTags('Store Settings')
@Controller()
export class SettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('settings/public')
  @ApiOperation({ summary: 'Get safe public storefront settings' })
  getPublic() {
    return this.prisma.storeSettings.findUnique({
      where: { id: 1 },
      select: {
        storeName: true,
        currency: true,
        vatRate: true,
        flatShippingFee: true,
        freeShippingThreshold: true,
        freeShippingByQtyEnabled: true,
        freeShippingMinQty: true,
        wholesaleMinOrderQty: true,
        guestCheckoutEnabled: true,
        maxImageUploadSizeMb: true,
        cashbackEnabled: true,
        cashbackType: true,
        cashbackValue: true,
        storefrontTheme: true,
        shopMegaMenu: true,
      },
    });
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Get('admin/settings')
  @ApiOperation({ summary: 'Get full singleton store settings (Admin)' })
  getAdmin() {
    return this.prisma.storeSettings.findUnique({ where: { id: 1 } });
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/settings')
  @ApiOperation({ summary: 'Update singleton store settings (Admin)' })
  updateAdmin(@Body() dto: UpdateStoreSettingsDto) {
    const { storefrontTheme, shopMegaMenu, ...rest } = dto;
    return this.prisma.storeSettings.update({
      where: { id: 1 },
      data: {
        ...rest,
        ...(storefrontTheme !== undefined && {
          storefrontTheme: storefrontTheme as Prisma.InputJsonValue,
        }),
        ...(shopMegaMenu !== undefined && {
          shopMegaMenu: shopMegaMenu as Prisma.InputJsonValue,
        }),
      },
    });
  }
}
