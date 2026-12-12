import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_TAX_RULES } from '../orders/billing.utils.js';

@Injectable()
export class MenuService {
  private menuCache: { data: unknown; expiresAt: number } | null = null;
  private taxCache: { data: unknown; expiresAt: number } | null = null;
  private showcaseCache = new Map<string, { data: unknown; expiresAt: number }>();

  constructor(private readonly prisma: PrismaService) {}

  async getMenu() {
    const now = Date.now();
    if (this.menuCache && now < this.menuCache.expiresAt) {
      return this.menuCache.data;
    }
    const data = await this.prisma.menuCategory.findMany({
      where: { isActive: true, items: { some: { isActive: true } } },
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            description: true,
            currentPricePaise: true,
            isAvailable: true,
            dietaryTags: true,
            imageUrl: true,
            optionGroups: {
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                name: true,
                isRequired: true,
                minSelect: true,
                maxSelect: true,
                options: {
                  where: { isAvailable: true },
                  orderBy: { sortOrder: 'asc' },
                  select: {
                    id: true,
                    name: true,
                    priceDeltaPaise: true,
                    isDefault: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    this.menuCache = { data, expiresAt: now + 15_000 };
    return data;
  }

  async getTaxConfig() {
    const now = Date.now();
    if (this.taxCache && now < this.taxCache.expiresAt) {
      return this.taxCache.data;
    }
    const existing = await this.prisma.restaurantSettings.findUnique({ where: { id: 'default' } });
    const data =
      existing ??
      (await this.prisma.restaurantSettings.create({
        data: { id: 'default', ...DEFAULT_TAX_RULES },
      }));
    this.taxCache = { data, expiresAt: now + 30_000 };
    return data;
  }

  async getShowcase(placement?: 'HERO' | 'GALLERY') {
    const now = Date.now();
    const key = placement || 'ALL';
    const cached = this.showcaseCache.get(key);
    if (cached && now < cached.expiresAt) {
      return cached.data;
    }
    const data = await this.prisma.showcaseCard.findMany({
      where: {
        isActive: true,
        ...(placement ? { placement } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    this.showcaseCache.set(key, { data, expiresAt: now + 15_000 });
    return data;
  }
}
