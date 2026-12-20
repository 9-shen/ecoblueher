import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/categories.dto';

@ApiTags('Categories')
@Controller()
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Public()
  @Get('categories')
  @ApiOperation({ summary: 'List visible storefront categories with product counts' })
  listPublic() {
    return this.categoriesService.listPublicCategories();
  }

  @Public()
  @Get('categories/:slug')
  @ApiOperation({ summary: 'Get public category by slug with direct subcategories' })
  getBySlug(@Param('slug') slug: string) {
    return this.categoriesService.getPublicCategoryBySlug(slug);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/categories')
  @ApiOperation({ summary: 'List all categories (Admin)' })
  listAdmin() {
    return this.categoriesService.listAdminCategories();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Post('admin/categories')
  @ApiOperation({ summary: 'Create a category (Admin)' })
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.createCategory(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/categories/:id')
  @ApiOperation({ summary: 'Update category with cycle-safe parent check (Admin)' })
  update(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.categoriesService.updateCategory(id, dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Delete('admin/categories/:id')
  @ApiOperation({ summary: 'Delete category, re-link children, fallback orphans to cat-default' })
  remove(@Param('id') id: string) {
    return this.categoriesService.deleteCategory(id);
  }
}
