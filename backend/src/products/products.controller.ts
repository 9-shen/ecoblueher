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
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import {
  AdminProductQueryDto,
  CreateProductDto,
  ImportProductsCsvDto,
  ShopCatalogQueryDto,
  UpdateProductDto,
} from './dto/products.dto';
import { ProductsService } from './products.service';

@ApiTags('Catalog & Products')
@Controller()
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Public()
  @Get('shop/products')
  @ApiOperation({ summary: 'Paginated storefront catalog with nested categories & attribute facets' })
  queryShop(@Query() query: ShopCatalogQueryDto) {
    return this.productsService.queryShopCatalog(query);
  }

  @Public()
  @Get('products/:slug')
  @ApiOperation({ summary: 'Get published product detail by slug with variations & swatches' })
  getBySlug(@Param('slug') slug: string) {
    return this.productsService.getPublicProductBySlug(slug);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/products')
  @ApiOperation({ summary: 'Paginated admin product listing' })
  listAdmin(@Query() query: AdminProductQueryDto) {
    return this.productsService.listAdminProducts(query);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/products/:id')
  @ApiOperation({ summary: 'Get full product detail (Admin)' })
  getAdminOne(@Param('id') id: string) {
    return this.productsService.getAdminProductById(id);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Post('admin/products')
  @ApiOperation({ summary: 'Create simple or variable product (Admin)' })
  create(@Body() dto: CreateProductDto) {
    return this.productsService.createProduct(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/products/:id')
  @ApiOperation({ summary: 'Update product, attributes, and variations atomically (Admin)' })
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.updateProduct(id, dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Post('admin/products/:id/generate-variations')
  @ApiOperation({ summary: 'Generate Cartesian SKU matrix preserving existing overrides (Admin)' })
  generateVariations(@Param('id') id: string) {
    return this.productsService.generateVariationsForProduct(id);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Post('admin/products/import-csv')
  @ApiOperation({ summary: 'Batch transactional CSV product import (Admin)' })
  importCsv(@Body() dto: ImportProductsCsvDto) {
    return this.productsService.importProductsCsv(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Delete('admin/products/:id')
  @ApiOperation({ summary: 'Delete product if not referenced by orders (Admin)' })
  remove(@Param('id') id: string) {
    return this.productsService.deleteProduct(id);
  }
}
