import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/categories.dto';

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140) || `cat-${randomBytes(3).toString('hex')}`;
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublicCategories() {
    const categories = await this.prisma.category.findMany({
      where: { visible: true },
      include: {
        _count: {
          select: { productCategories: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return categories.map((c) => ({
      ...c,
      productCount: c._count.productCategories,
    }));
  }

  async getPublicCategoryBySlug(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: {
        children: {
          where: { visible: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
        _count: { select: { productCategories: true } },
      },
    });
    if (!category || !category.visible) {
      throw new NotFoundException('Category not found.');
    }
    return {
      ...category,
      productCount: category._count.productCategories,
    };
  }

  async listAdminCategories() {
    const categories = await this.prisma.category.findMany({
      include: {
        _count: {
          select: { productCategories: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return categories.map((c) => ({
      ...c,
      productCount: c._count.productCategories,
    }));
  }

  async createCategory(dto: CreateCategoryDto) {
    const slug = slugify(dto.slug || dto.name);
    const exists = await this.prisma.category.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (exists) {
      throw new ConflictException(`Category slug "${slug}" already exists.`);
    }

    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({
        where: { id: dto.parentId },
        select: { id: true },
      });
      if (!parent) {
        throw new BadRequestException('Selected parent category does not exist.');
      }
    }

    return this.prisma.category.create({
      data: {
        id: `cat-${randomBytes(5).toString('hex')}`,
        parentId: dto.parentId ?? null,
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() ?? '',
        featuredImage: dto.featuredImage?.trim() || null,
        metaTitle: dto.metaTitle?.trim() || null,
        metaDescription: dto.metaDescription?.trim() || null,
        sortOrder: dto.sortOrder ?? 0,
        visible: dto.visible ?? true,
        isDefault: false,
      },
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const target = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true, parentId: true, isDefault: true },
    });
    if (!target) {
      throw new NotFoundException('Category not found.');
    }

    if (dto.parentId !== undefined && dto.parentId !== target.parentId) {
      if (dto.parentId) {
        const createsCycle = await this.wouldCreateCategoryCycle(id, dto.parentId);
        if (createsCycle) {
          throw new BadRequestException(
            'Parent assignment rejected: it would create a circular category hierarchy.',
          );
        }
      }
    }

    const slug = dto.slug ? slugify(dto.slug) : undefined;

    return this.prisma.category.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(slug !== undefined && { slug }),
        ...(dto.parentId !== undefined && { parentId: dto.parentId }),
        ...(dto.description !== undefined && { description: dto.description.trim() }),
        ...(dto.featuredImage !== undefined && {
          featuredImage: dto.featuredImage?.trim() || null,
        }),
        ...(dto.metaTitle !== undefined && {
          metaTitle: dto.metaTitle?.trim() || null,
        }),
        ...(dto.metaDescription !== undefined && {
          metaDescription: dto.metaDescription?.trim() || null,
        }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        ...(dto.visible !== undefined && { visible: dto.visible }),
      },
    });
  }

  /**
   * Protects default fallback category, re-links child categories to parent,
   * and reassigns products that would become uncategorized to cat-default.
   */
  async deleteCategory(id: string) {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.category.findUnique({
        where: { id },
        select: { id: true, parentId: true, isDefault: true },
      });
      if (!target) {
        throw new NotFoundException('Category not found.');
      }
      if (target.isDefault || target.id === 'cat-default') {
        throw new BadRequestException(
          'The default fallback category cannot be deleted.',
        );
      }

      // Re-link child categories
      const relinkedChildren = await tx.category.updateMany({
        where: { parentId: target.id },
        data: { parentId: target.parentId },
      });

      // Find products linked to this category
      const links = await tx.productCategory.findMany({
        where: { categoryId: target.id },
        select: { productId: true },
      });
      const affectedProductIds = links.map((l) => l.productId);

      // Delete category (cascades product_categories rows for target.id)
      await tx.category.delete({ where: { id: target.id } });

      // Ensure affected products still have at least one category (fallback to cat-default)
      if (affectedProductIds.length > 0) {
        const remaining = await tx.productCategory.findMany({
          where: { productId: { in: affectedProductIds } },
          select: { productId: true },
        });
        const stillCategorized = new Set(remaining.map((r) => r.productId));
        const orphaned = affectedProductIds.filter((pid) => !stillCategorized.has(pid));

        if (orphaned.length > 0) {
          await tx.productCategory.createMany({
            data: orphaned.map((productId) => ({
              productId,
              categoryId: 'cat-default',
            })),
            skipDuplicates: true,
          });
        }
      }

      return {
        deleted: true,
        id: target.id,
        relinkedChildren: relinkedChildren.count,
      };
    });
  }

  async wouldCreateCategoryCycle(
    categoryId: string,
    candidateParentId: string,
  ): Promise<boolean> {
    if (candidateParentId === categoryId) return true;

    const visited = new Set<string>([categoryId]);
    let currentId: string | null = candidateParentId;

    while (currentId) {
      if (visited.has(currentId)) return true;
      visited.add(currentId);

      const node: { parentId: string | null } | null =
        await this.prisma.category.findUnique({
          where: { id: currentId },
          select: { parentId: true },
        });
      if (!node) {
        throw new BadRequestException('Selected parent category does not exist.');
      }
      currentId = node.parentId;
    }

    return false;
  }

  /**
   * Collects categoryId and all nested descendant category IDs for storefront filtering.
   */
  async getCategoryAndDescendantIds(slugOrId: string): Promise<{
    activeCategory: { id: string; name: string; slug: string; parentId: string | null } | null;
    descendantIds: string[];
  }> {
    const all = await this.prisma.category.findMany({
      select: { id: true, name: true, slug: true, parentId: true },
    });

    const active =
      all.find((c) => c.slug === slugOrId || c.id === slugOrId) ?? null;
    if (!active) {
      return { activeCategory: null, descendantIds: [] };
    }

    const result = new Set<string>([active.id]);
    const queue = [active.id];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const cat of all) {
        if (cat.parentId === current && !result.has(cat.id)) {
          result.add(cat.id);
          queue.push(cat.id);
        }
      }
    }

    return {
      activeCategory: active,
      descendantIds: Array.from(result),
    };
  }
}
