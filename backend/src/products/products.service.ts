import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProductType } from '@prisma/client';
import { randomBytes } from 'crypto';
import { CategoriesService } from '../categories/categories.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminProductQueryDto,
  CreateProductDto,
  ImportProductsCsvDto,
  ShopCatalogQueryDto,
  UpdateProductDto,
} from './dto/products.dto';
import {
  computeNormalizedProductSummary,
  generateVariationCombinations,
  inferAttributeDisplayType,
  sanitizeRichHtml,
} from './product-domain.util';

function slugify(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 180) || `prod-${randomBytes(3).toString('hex')}`
  );
}

const PRODUCT_FULL_INCLUDE = {
  productCategories: {
    include: {
      category: {
        select: { id: true, name: true, slug: true, parentId: true },
      },
    },
  },
  attributes: true,
  variations: true,
} satisfies Prisma.ProductInclude;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categoriesService: CategoriesService,
  ) {}

  // ==========================================================================
  // Public Storefront Catalog Query & PDP
  // ==========================================================================

  async queryShopCatalog(query: ShopCatalogQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;

    const where: Prisma.ProductWhereInput = {
      status: 'published',
    };

    let activeCategory: {
      id: string;
      name: string;
      slug: string;
      parentId: string | null;
    } | null = null;
    let childSubcategories: Array<{ id: string; name: string; slug: string }> = [];

    if (query.category && query.category !== 'all') {
      const catLookup = await this.categoriesService.getCategoryAndDescendantIds(
        query.category,
      );
      activeCategory = catLookup.activeCategory;
      if (catLookup.descendantIds.length > 0) {
        where.productCategories = {
          some: { categoryId: { in: catLookup.descendantIds } },
        };
        childSubcategories = await this.prisma.category.findMany({
          where: { parentId: activeCategory!.id, visible: true },
          select: { id: true, name: true, slug: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        });
      } else {
        // Requested category does not exist -> empty result
        return {
          items: [],
          page,
          pageSize,
          totalItems: 0,
          totalPages: 1,
          hasPrev: false,
          hasNext: false,
          activeCategory: null,
          childSubcategories: [],
          facets: { colors: [], sizes: [] },
        };
      }
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { shortDescription: { contains: q, mode: 'insensitive' } },
        { sku: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (query.inStockOnly) {
      where.stockQty = { gt: 0 };
    }

    const candidates = await this.prisma.product.findMany({
      where,
      include: PRODUCT_FULL_INCLUDE,
    });

    // Extract available color & size facets from category/search-scoped pool
    const colorSet = new Set<string>();
    const sizeSet = new Set<string>();
    for (const prod of candidates) {
      for (const attr of prod.attributes) {
        const vals = Array.isArray(attr.values) ? (attr.values as string[]) : [];
        if (attr.displayType === 'color') {
          vals.forEach((v) => colorSet.add(v));
        } else if (attr.displayType === 'size') {
          vals.forEach((v) => sizeSet.add(v));
        }
      }
    }

    // Filter by color / size facet if requested
    let filtered = candidates;
    if (query.color && query.color !== 'all') {
      const targetColor = query.color.trim().toLowerCase();
      filtered = filtered.filter((p) =>
        p.attributes.some(
          (a) =>
            a.displayType === 'color' &&
            Array.isArray(a.values) &&
            (a.values as string[]).some((v) => v.toLowerCase() === targetColor),
        ),
      );
    }

    if (query.size && query.size !== 'all') {
      const targetSize = query.size.trim().toLowerCase();
      filtered = filtered.filter((p) =>
        p.attributes.some(
          (a) =>
            a.displayType === 'size' &&
            Array.isArray(a.values) &&
            (a.values as string[]).some((v) => v.toLowerCase() === targetSize),
        ),
      );
    }

    // Deterministic sorting
    filtered.sort((a, b) => {
      const effA = Number(a.salePrice ?? a.regularPrice);
      const effB = Number(b.salePrice ?? b.regularPrice);
      if (query.sort === 'price_asc') return effA - effB;
      if (query.sort === 'price_desc') return effB - effA;
      if (query.sort === 'newest') {
        return b.createdAt.getTime() - a.createdAt.getTime();
      }
      // featured default
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize);

    return {
      items,
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages,
      activeCategory,
      childSubcategories,
      facets: {
        colors: Array.from(colorSet).sort(),
        sizes: Array.from(sizeSet).sort(),
      },
    };
  }

  async getPublicProductBySlug(slug: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: {
        ...PRODUCT_FULL_INCLUDE,
        variations: {
          where: { enabled: true },
        },
      },
    });
    if (!product || product.status !== 'published') {
      throw new NotFoundException('Product not found.');
    }
    return product;
  }

  // ==========================================================================
  // Admin Product CRUD, Variation Generator & CSV Import
  // ==========================================================================

  async listAdminProducts(query: AdminProductQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.ProductWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.productType) where.productType = query.productType;
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { sku: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: PRODUCT_FULL_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getAdminProductById(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: PRODUCT_FULL_INCLUDE,
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return product;
  }

  async createProduct(dto: CreateProductDto) {
    const productType = dto.productType ?? ProductType.simple;
    const slug = slugify(dto.slug || dto.title);
    const categoryIds =
      dto.categoryIds && dto.categoryIds.length > 0
        ? Array.from(new Set(dto.categoryIds))
        : ['cat-default'];

    const variationsInput = dto.variations ?? [];
    const normalized = computeNormalizedProductSummary({
      productType,
      regularPrice: dto.regularPrice,
      salePrice: dto.salePrice ?? null,
      stockQty: dto.stockQty ?? 0,
      variations: variationsInput.map((v) => ({
        regularPrice: v.regularPrice,
        salePrice: v.salePrice ?? null,
        stockQty: v.stockQty,
        enabled: v.enabled ?? true,
      })),
    });

    const productId = `prod-${randomBytes(5).toString('hex')}`;

    return this.prisma.$transaction(async (tx) => {
      await tx.product.create({
        data: {
          id: productId,
          productType,
          title: dto.title.trim(),
          slug,
          shortDescription: sanitizeRichHtml(dto.shortDescription ?? ''),
          longDescription: sanitizeRichHtml(dto.longDescription ?? ''),
          sku: dto.sku.trim(),
          regularPrice: normalized.regularPrice,
          salePrice: normalized.salePrice,
          wholesalePrice: dto.wholesalePrice ?? null,
          wholesaleMinQty: dto.wholesaleMinQty ?? null,
          stockQty: normalized.stockQty,
          lowStockThreshold: dto.lowStockThreshold ?? 3,
          featuredImage: dto.featuredImage?.trim() ?? '',
          galleryImages: dto.galleryImages ?? [],
          tags: dto.tags ?? [],
          weightKg: dto.weightKg ?? 0,
          dimensions: dto.dimensions?.trim() ?? '',
          status: dto.status ?? 'published',
          affiliateCommissionOverride: dto.affiliateCommissionOverride ?? null,
          affiliateCommissionType: dto.affiliateCommissionType ?? 'percentage',
          mlmExcluded: dto.mlmExcluded ?? false,
          featured: dto.featured ?? false,
          productCategories: {
            create: categoryIds.map((categoryId) => ({ categoryId })),
          },
          attributes: dto.attributes?.length
            ? {
                create: dto.attributes.map((a) => ({
                  id: a.id || `attr-${randomBytes(5).toString('hex')}`,
                  name: a.name.trim(),
                  values: a.values,
                  usedForVariations: a.usedForVariations ?? true,
                  displayType: inferAttributeDisplayType(a.name, a.displayType),
                  swatches: a.swatches ?? Prisma.JsonNull,
                })),
              }
            : undefined,
          variations: variationsInput.length
            ? {
                create: variationsInput.map((v) => ({
                  id: v.id || `var-${randomBytes(5).toString('hex')}`,
                  sku: v.sku.trim(),
                  attributes: v.attributes,
                  regularPrice: v.regularPrice,
                  salePrice: v.salePrice ?? null,
                  wholesalePrice: v.wholesalePrice ?? null,
                  stockQty: v.stockQty,
                  image: v.image ?? null,
                  enabled: v.enabled ?? true,
                })),
              }
            : undefined,
        },
      });

      return tx.product.findUniqueOrThrow({
        where: { id: productId },
        include: PRODUCT_FULL_INCLUDE,
      });
    });
  }

  async updateProduct(id: string, dto: UpdateProductDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id },
        include: { variations: true },
      });
      if (!existing) {
        throw new NotFoundException('Product not found.');
      }

      const nextType = dto.productType ?? existing.productType;
      const nextVariations = dto.variations
        ? dto.variations.map((v) => ({
            regularPrice: v.regularPrice,
            salePrice: v.salePrice ?? null,
            stockQty: v.stockQty,
            enabled: v.enabled ?? true,
          }))
        : existing.variations.map((v) => ({
            regularPrice: Number(v.regularPrice),
            salePrice: v.salePrice != null ? Number(v.salePrice) : null,
            stockQty: v.stockQty,
            enabled: v.enabled,
          }));

      const normalized = computeNormalizedProductSummary({
        productType: nextType,
        regularPrice: dto.regularPrice ?? Number(existing.regularPrice),
        salePrice:
          dto.salePrice !== undefined
            ? dto.salePrice
            : existing.salePrice != null
              ? Number(existing.salePrice)
              : null,
        stockQty: dto.stockQty ?? existing.stockQty,
        variations: nextVariations,
      });

      if (dto.categoryIds) {
        const nextCatIds =
          dto.categoryIds.length > 0
            ? Array.from(new Set(dto.categoryIds))
            : ['cat-default'];
        await tx.productCategory.deleteMany({ where: { productId: id } });
        await tx.productCategory.createMany({
          data: nextCatIds.map((categoryId) => ({ productId: id, categoryId })),
        });
      }

      if (dto.attributes) {
        await tx.productAttribute.deleteMany({ where: { productId: id } });
        if (dto.attributes.length > 0) {
          await tx.productAttribute.createMany({
            data: dto.attributes.map((a) => ({
              id: a.id || `attr-${randomBytes(5).toString('hex')}`,
              productId: id,
              name: a.name.trim(),
              values: a.values,
              usedForVariations: a.usedForVariations ?? true,
              displayType: inferAttributeDisplayType(a.name, a.displayType),
              swatches: a.swatches ?? Prisma.JsonNull,
            })),
          });
        }
      }

      if (dto.variations) {
        await tx.productVariation.deleteMany({ where: { productId: id } });
        if (dto.variations.length > 0) {
          await tx.productVariation.createMany({
            data: dto.variations.map((v) => ({
              id: v.id || `var-${randomBytes(5).toString('hex')}`,
              productId: id,
              sku: v.sku.trim(),
              attributes: v.attributes,
              regularPrice: v.regularPrice,
              salePrice: v.salePrice ?? null,
              wholesalePrice: v.wholesalePrice ?? null,
              stockQty: v.stockQty,
              image: v.image ?? null,
              enabled: v.enabled ?? true,
            })),
          });
        }
      }

      await tx.product.update({
        where: { id },
        data: {
          productType: nextType,
          ...(dto.title !== undefined && { title: dto.title.trim() }),
          ...(dto.slug !== undefined && { slug: slugify(dto.slug) }),
          ...(dto.shortDescription !== undefined && {
            shortDescription: sanitizeRichHtml(dto.shortDescription),
          }),
          ...(dto.longDescription !== undefined && {
            longDescription: sanitizeRichHtml(dto.longDescription),
          }),
          ...(dto.sku !== undefined && { sku: dto.sku.trim() }),
          regularPrice: normalized.regularPrice,
          salePrice: normalized.salePrice,
          stockQty: normalized.stockQty,
          ...(dto.wholesalePrice !== undefined && {
            wholesalePrice: dto.wholesalePrice,
          }),
          ...(dto.wholesaleMinQty !== undefined && {
            wholesaleMinQty: dto.wholesaleMinQty,
          }),
          ...(dto.lowStockThreshold !== undefined && {
            lowStockThreshold: dto.lowStockThreshold,
          }),
          ...(dto.featuredImage !== undefined && {
            featuredImage: dto.featuredImage.trim(),
          }),
          ...(dto.galleryImages !== undefined && {
            galleryImages: dto.galleryImages,
          }),
          ...(dto.tags !== undefined && { tags: dto.tags }),
          ...(dto.weightKg !== undefined && { weightKg: dto.weightKg }),
          ...(dto.dimensions !== undefined && { dimensions: dto.dimensions.trim() }),
          ...(dto.status !== undefined && { status: dto.status }),
          ...(dto.affiliateCommissionOverride !== undefined && {
            affiliateCommissionOverride: dto.affiliateCommissionOverride,
          }),
          ...(dto.affiliateCommissionType !== undefined && {
            affiliateCommissionType: dto.affiliateCommissionType,
          }),
          ...(dto.mlmExcluded !== undefined && { mlmExcluded: dto.mlmExcluded }),
          ...(dto.featured !== undefined && { featured: dto.featured }),
        },
      });

      return tx.product.findUniqueOrThrow({
        where: { id },
        include: PRODUCT_FULL_INCLUDE,
      });
    });
  }

  async generateVariationsForProduct(id: string) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id },
        include: { attributes: true, variations: true },
      });
      if (!product) {
        throw new NotFoundException('Product not found.');
      }

      const generated = generateVariationCombinations({
        baseSku: product.sku,
        attributes: product.attributes.map((a) => ({
          name: a.name,
          values: Array.isArray(a.values) ? (a.values as string[]) : [],
          usedForVariations: a.usedForVariations,
          displayType: a.displayType,
        })),
        existingVariations: product.variations.map((v) => ({
          id: v.id,
          sku: v.sku,
          attributes: (v.attributes as Record<string, string>) ?? {},
          regularPrice: Number(v.regularPrice),
          salePrice: v.salePrice != null ? Number(v.salePrice) : null,
          wholesalePrice: v.wholesalePrice != null ? Number(v.wholesalePrice) : null,
          stockQty: v.stockQty,
          image: v.image,
          enabled: v.enabled,
        })),
        defaultRegularPrice: Number(product.regularPrice),
        defaultSalePrice: product.salePrice != null ? Number(product.salePrice) : null,
        defaultWholesalePrice:
          product.wholesalePrice != null ? Number(product.wholesalePrice) : null,
      });

      if (generated.length === 0) {
        throw new BadRequestException(
          'Add at least one attribute with values used for variations first.',
        );
      }

      await tx.productVariation.deleteMany({ where: { productId: id } });
      await tx.productVariation.createMany({
        data: generated.map((v) => ({
          id: v.id || `var-${randomBytes(5).toString('hex')}`,
          productId: id,
          sku: v.sku,
          attributes: v.attributes,
          regularPrice: v.regularPrice,
          salePrice: v.salePrice ?? null,
          wholesalePrice: v.wholesalePrice ?? null,
          stockQty: v.stockQty,
          image: v.image ?? null,
          enabled: v.enabled,
        })),
      });

      const summary = computeNormalizedProductSummary({
        productType: ProductType.variable,
        regularPrice: Number(product.regularPrice),
        salePrice: product.salePrice != null ? Number(product.salePrice) : null,
        stockQty: product.stockQty,
        variations: generated.map((v) => ({
          regularPrice: v.regularPrice,
          salePrice: v.salePrice ?? null,
          stockQty: v.stockQty,
          enabled: v.enabled,
        })),
      });

      await tx.product.update({
        where: { id },
        data: {
          productType: ProductType.variable,
          regularPrice: summary.regularPrice,
          salePrice: summary.salePrice,
          stockQty: summary.stockQty,
        },
      });

      return tx.product.findUniqueOrThrow({
        where: { id },
        include: PRODUCT_FULL_INCLUDE,
      });
    });
  }

  async importProductsCsv(dto: ImportProductsCsvDto) {
    if (!dto.rows.length) {
      throw new BadRequestException('CSV import requires at least one row.');
    }

    return this.prisma.$transaction(async (tx) => {
      const categories = await tx.category.findMany({
        select: { id: true, slug: true },
      });
      const catBySlug = new Map(categories.map((c) => [c.slug, c.id]));

      let created = 0;
      let updated = 0;

      for (const row of dto.rows) {
        const sku = row.sku.trim();
        const existing = await tx.product.findUnique({
          where: { sku },
          select: { id: true },
        });
        const categoryId =
          (row.categorySlug && catBySlug.get(row.categorySlug.trim().toLowerCase())) ||
          'cat-default';

        if (existing) {
          await tx.product.update({
            where: { id: existing.id },
            data: {
              title: row.title.trim(),
              regularPrice: row.regularPrice,
              salePrice: row.salePrice ?? null,
              wholesalePrice: row.wholesalePrice ?? null,
              stockQty: row.stockQty ?? 0,
              status: row.status ?? 'published',
            },
          });
          updated += 1;
        } else {
          const prodId = `prod-${randomBytes(5).toString('hex')}`;
          await tx.product.create({
            data: {
              id: prodId,
              productType: ProductType.simple,
              title: row.title.trim(),
              slug: slugify(row.slug || `${row.title}-${sku}`),
              shortDescription: '',
              longDescription: '',
              sku,
              regularPrice: row.regularPrice,
              salePrice: row.salePrice ?? null,
              wholesalePrice: row.wholesalePrice ?? null,
              stockQty: row.stockQty ?? 0,
              featuredImage: '',
              galleryImages: [],
              tags: [],
              dimensions: '',
              status: row.status ?? 'published',
              productCategories: {
                create: [{ categoryId }],
              },
            },
          });
          created += 1;
        }
      }

      return { imported: dto.rows.length, created, updated };
    });
  }

  async deleteProduct(id: string) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, _count: { select: { orderItems: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Product not found.');
    }
    if (existing._count.orderItems > 0) {
      throw new ConflictException(
        'Cannot delete a product referenced by existing orders. Set status to private or draft instead.',
      );
    }

    await this.prisma.product.delete({ where: { id } });
    return { deleted: true, id };
  }
}
