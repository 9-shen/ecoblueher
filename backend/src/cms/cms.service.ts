import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeRichHtml } from '../products/product-domain.util';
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

@Injectable()
export class CmsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicStorefrontCms() {
    const [slides, blocks, settings] = await Promise.all([
      this.prisma.heroSlide.findMany({
        where: { active: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.homepageBlock.findMany({
        where: { active: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.storeSettings.findUnique({
        where: { id: 1 },
        select: {
          storeName: true,
          storefrontTheme: true,
          shopMegaMenu: true,
        },
      }),
    ]);

    return {
      slides,
      homepageBlocks: blocks,
      storeName: settings?.storeName ?? 'ecoblueher',
      storefrontTheme: settings?.storefrontTheme ?? null,
      shopMegaMenu: settings?.shopMegaMenu ?? null,
    };
  }

  async getPublicPageBySlug(slug: string) {
    const page = await this.prisma.cmsPage.findUnique({ where: { slug } });
    if (!page) throw new NotFoundException('CMS page not found.');
    return page;
  }

  async submitContactMessage(dto: SubmitContactMessageDto) {
    return this.prisma.contactMessage.create({
      data: {
        id: `msg-${randomBytes(5).toString('hex')}`,
        name: dto.name.trim(),
        email: dto.email.trim().toLowerCase(),
        subject: dto.subject.trim(),
        message: dto.message.trim(),
        status: 'new',
      },
    });
  }

  // Admin Slides
  listSlides() {
    return this.prisma.heroSlide.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  createSlide(dto: CreateHeroSlideDto) {
    return this.prisma.heroSlide.create({
      data: {
        id: `slide-${randomBytes(5).toString('hex')}`,
        title: dto.title.trim(),
        subtitle: dto.subtitle.trim(),
        buttonText: dto.buttonText.trim(),
        buttonLink: dto.buttonLink.trim(),
        image: dto.image.trim(),
        active: dto.active ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async updateSlide(id: string, dto: UpdateHeroSlideDto) {
    const exists = await this.prisma.heroSlide.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException('Hero slide not found.');
    return this.prisma.heroSlide.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.subtitle !== undefined && { subtitle: dto.subtitle.trim() }),
        ...(dto.buttonText !== undefined && { buttonText: dto.buttonText.trim() }),
        ...(dto.buttonLink !== undefined && { buttonLink: dto.buttonLink.trim() }),
        ...(dto.image !== undefined && { image: dto.image.trim() }),
        ...(dto.active !== undefined && { active: dto.active }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      },
    });
  }

  async deleteSlide(id: string) {
    await this.prisma.heroSlide.delete({ where: { id } });
    return { deleted: true, id };
  }

  async replaceSlides(dto: ReplaceHeroSlidesDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.heroSlide.deleteMany();
      if (dto.slides.length > 0) {
        await tx.heroSlide.createMany({
          data: dto.slides.map((s, idx) => ({
            id: s.id?.trim() || `slide-${randomBytes(5).toString('hex')}`,
            title: (s.title ?? '').trim(),
            subtitle: (s.subtitle ?? '').trim(),
            buttonText: (s.buttonText ?? 'Shop Now').trim(),
            buttonLink: (s.buttonLink ?? '/shop').trim(),
            image: (s.image ?? '').trim(),
            active: s.active ?? true,
            sortOrder: s.order ?? s.sortOrder ?? idx + 1,
          })),
        });
      }
      return tx.heroSlide.findMany({ orderBy: { sortOrder: 'asc' } });
    });
  }

  // Admin Homepage Blocks
  listBlocks() {
    return this.prisma.homepageBlock.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  createBlock(dto: CreateHomepageBlockDto) {
    return this.prisma.homepageBlock.create({
      data: {
        id: `blk-${randomBytes(5).toString('hex')}`,
        type: dto.type,
        title: dto.title.trim(),
        subtitle: dto.subtitle?.trim() ?? '',
        active: dto.active ?? true,
        sortOrder: dto.sortOrder ?? 0,
        itemCount: dto.itemCount ?? 6,
        categoryId: dto.categoryId ?? null,
        categoryIds: dto.categoryIds ?? Prisma.JsonNull,
        ctaLabel: dto.ctaLabel ?? null,
        ctaHref: dto.ctaHref ?? null,
        flashEndsAt: dto.flashEndsAt ? new Date(dto.flashEndsAt) : null,
        flashBadgeText: dto.flashBadgeText ?? null,
        flashProductIds: dto.flashProductIds ?? Prisma.JsonNull,
        displayMode: dto.displayMode ?? null,
        columns: dto.columns ?? null,
        accentColor: dto.accentColor ?? null,
        backgroundColor: dto.backgroundColor ?? null,
        cardStyle: dto.cardStyle ?? null,
        showStockBar: dto.showStockBar ?? null,
        showBuyNow: dto.showBuyNow ?? null,
      },
    });
  }

  async updateBlock(id: string, dto: UpdateHomepageBlockDto) {
    const exists = await this.prisma.homepageBlock.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException('Homepage block not found.');
    return this.prisma.homepageBlock.update({
      where: { id },
      data: {
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.subtitle !== undefined && { subtitle: dto.subtitle.trim() }),
        ...(dto.active !== undefined && { active: dto.active }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        ...(dto.itemCount !== undefined && { itemCount: dto.itemCount }),
        ...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
        ...(dto.categoryIds !== undefined && { categoryIds: dto.categoryIds }),
        ...(dto.ctaLabel !== undefined && { ctaLabel: dto.ctaLabel }),
        ...(dto.ctaHref !== undefined && { ctaHref: dto.ctaHref }),
        ...(dto.flashEndsAt !== undefined && {
          flashEndsAt: dto.flashEndsAt ? new Date(dto.flashEndsAt) : null,
        }),
        ...(dto.flashBadgeText !== undefined && {
          flashBadgeText: dto.flashBadgeText,
        }),
        ...(dto.flashProductIds !== undefined && {
          flashProductIds: dto.flashProductIds,
        }),
        ...(dto.displayMode !== undefined && { displayMode: dto.displayMode }),
        ...(dto.columns !== undefined && { columns: dto.columns }),
        ...(dto.accentColor !== undefined && { accentColor: dto.accentColor }),
        ...(dto.backgroundColor !== undefined && {
          backgroundColor: dto.backgroundColor,
        }),
        ...(dto.cardStyle !== undefined && { cardStyle: dto.cardStyle }),
        ...(dto.showStockBar !== undefined && { showStockBar: dto.showStockBar }),
        ...(dto.showBuyNow !== undefined && { showBuyNow: dto.showBuyNow }),
      },
    });
  }

  async deleteBlock(id: string) {
    await this.prisma.homepageBlock.delete({ where: { id } });
    return { deleted: true, id };
  }

  async replaceBlocks(dto: ReplaceHomepageBlocksDto) {
    return this.prisma.$transaction(async (tx) => {
      // Validate categoryIds if provided so invalid FK doesn't break save
      const existingCats = await tx.category.findMany({ select: { id: true } });
      const validCatIds = new Set(existingCats.map((c) => c.id));

      await tx.homepageBlock.deleteMany();
      if (dto.blocks.length > 0) {
        await tx.homepageBlock.createMany({
          data: dto.blocks.map((b, idx) => ({
            id: b.id?.trim() || `blk-${randomBytes(5).toString('hex')}`,
            type: b.type,
            title: (b.title ?? '').trim(),
            subtitle: (b.subtitle ?? '').trim(),
            active: b.active ?? true,
            sortOrder: b.order ?? b.sortOrder ?? idx + 1,
            itemCount: b.itemCount ?? 6,
            categoryId:
              b.categoryId && validCatIds.has(b.categoryId) ? b.categoryId : null,
            categoryIds: b.categoryIds ?? Prisma.JsonNull,
            ctaLabel: b.ctaLabel ?? null,
            ctaHref: b.ctaHref ?? null,
            flashEndsAt: b.flashEndsAt ? new Date(b.flashEndsAt) : null,
            flashBadgeText: b.flashBadgeText ?? null,
            flashProductIds: b.flashProductIds ?? Prisma.JsonNull,
            displayMode: b.displayMode ?? null,
            columns: b.columns ?? null,
            accentColor: b.accentColor ?? null,
            backgroundColor: b.backgroundColor ?? null,
            cardStyle: b.cardStyle ?? null,
            showStockBar: b.showStockBar ?? null,
            showBuyNow: b.showBuyNow ?? null,
          })),
        });
      }
      return tx.homepageBlock.findMany({ orderBy: { sortOrder: 'asc' } });
    });
  }

  // Admin CMS Pages
  listPages() {
    return this.prisma.cmsPage.findMany({ orderBy: { slug: 'asc' } });
  }

  upsertPage(dto: UpsertCmsPageDto) {
    const slug = dto.slug.trim().toLowerCase();
    return this.prisma.cmsPage.upsert({
      where: { slug },
      update: {
        title: dto.title.trim(),
        excerpt: dto.excerpt?.trim() ?? '',
        content: sanitizeRichHtml(dto.content),
        updatedAt: new Date(),
      },
      create: {
        id: `page-${randomBytes(5).toString('hex')}`,
        slug,
        title: dto.title.trim(),
        excerpt: dto.excerpt?.trim() ?? '',
        content: sanitizeRichHtml(dto.content),
      },
    });
  }

  // Admin Contact Messages
  listContactMessages() {
    return this.prisma.contactMessage.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  updateContactMessageStatus(id: string, dto: UpdateContactMessageStatusDto) {
    return this.prisma.contactMessage.update({
      where: { id },
      data: { status: dto.status },
    });
  }
}
