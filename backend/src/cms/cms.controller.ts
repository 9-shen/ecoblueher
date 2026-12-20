import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import { CmsService } from './cms.service';
import {
  CreateHeroSlideDto,
  CreateHomepageBlockDto,
  ReplaceHeroSlidesDto,
  ReplaceHomepageBlocksDto,
  SubmitContactMessageDto,
  UpdateContactMessageStatusDto,
  UpdateHeroSlideDto,
  UpdateHomepageBlockDto,
  UpsertCmsPageDto,
} from './dto/cms.dto';

@ApiTags('CMS & Storefront Appearance')
@Controller()
export class CmsController {
  constructor(private readonly cmsService: CmsService) {}

  @Public()
  @Get('cms/storefront')
  @ApiOperation({ summary: 'Public storefront slides, homepage blocks, theme & mega menu' })
  getStorefront() {
    return this.cmsService.getPublicStorefrontCms();
  }

  @Public()
  @Get('cms/pages/:slug')
  @ApiOperation({ summary: 'Get public CMS page by slug' })
  getPage(@Param('slug') slug: string) {
    return this.cmsService.getPublicPageBySlug(slug);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('cms/contact')
  @ApiOperation({ summary: 'Submit a public contact inquiry' })
  submitContact(@Body() dto: SubmitContactMessageDto) {
    return this.cmsService.submitContactMessage(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Get('admin/cms/slides')
  listSlides() {
    return this.cmsService.listSlides();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Post('admin/cms/slides')
  createSlide(@Body() dto: CreateHeroSlideDto) {
    return this.cmsService.createSlide(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/cms/slides/:id')
  updateSlide(@Param('id') id: string, @Body() dto: UpdateHeroSlideDto) {
    return this.cmsService.updateSlide(id, dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Put('admin/cms/slides')
  @ApiOperation({ summary: 'Replace all hero slides in a transaction (Admin)' })
  replaceSlides(@Body() dto: ReplaceHeroSlidesDto) {
    return this.cmsService.replaceSlides(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Delete('admin/cms/slides/:id')
  deleteSlide(@Param('id') id: string) {
    return this.cmsService.deleteSlide(id);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Get('admin/cms/blocks')
  listBlocks() {
    return this.cmsService.listBlocks();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Post('admin/cms/blocks')
  createBlock(@Body() dto: CreateHomepageBlockDto) {
    return this.cmsService.createBlock(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/cms/blocks/:id')
  updateBlock(@Param('id') id: string, @Body() dto: UpdateHomepageBlockDto) {
    return this.cmsService.updateBlock(id, dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Put('admin/cms/blocks')
  @ApiOperation({ summary: 'Replace all homepage sections in a transaction (Admin)' })
  replaceBlocks(@Body() dto: ReplaceHomepageBlocksDto) {
    return this.cmsService.replaceBlocks(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Delete('admin/cms/blocks/:id')
  deleteBlock(@Param('id') id: string) {
    return this.cmsService.deleteBlock(id);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Get('admin/cms/pages')
  listPages() {
    return this.cmsService.listPages();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Put('admin/cms/pages')
  upsertPage(@Body() dto: UpsertCmsPageDto) {
    return this.cmsService.upsertPage(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/cms/contact-messages')
  listMessages() {
    return this.cmsService.listContactMessages();
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Patch('admin/cms/contact-messages/:id')
  updateMessage(
    @Param('id') id: string,
    @Body() dto: UpdateContactMessageStatusDto,
  ) {
    return this.cmsService.updateContactMessageStatus(id, dto);
  }
}
