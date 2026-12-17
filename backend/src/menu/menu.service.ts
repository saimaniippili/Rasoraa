import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_TAX_RULES } from '../orders/billing.utils.js';

@Injectable()
export class MenuService {
  private menuCache: { data: unknown; expiresAt: number } | null = null;
  private menuInFlight: Promise<unknown> | null = null;
  private taxCache: { data: unknown; expiresAt: number } | null = null;
  private taxInFlight: Promise<unknown> | null = null;
  private showcaseCache = new Map<string, { data: unknown; expiresAt: number }>();
  private showcaseInFlight = new Map<string, Promise<unknown>>();

  constructor(private readonly prisma: PrismaService) {}

  invalidateAll() {
    this.menuCache = null;
    this.taxCache = null;
    this.showcaseCache.clear();
  }

  async getMenu() {
    const now = Date.now();
    if (this.menuCache && now < this.menuCache.expiresAt) {
      return this.menuCache.data;
    }
    if (this.menuInFlight) {
      return this.menuInFlight;
    }

    this.menuInFlight = this.prisma.menuCategory
      .findMany({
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
      })
      .then((data) => {
        this.menuCache = { data, expiresAt: Date.now() + 30_000 };
        return data;
      })
      .finally(() => {
        this.menuInFlight = null;
      });

    return this.menuInFlight;
  }

  async getTaxConfig() {
    const now = Date.now();
    if (this.taxCache && now < this.taxCache.expiresAt) {
      return this.taxCache.data;
    }
    if (this.taxInFlight) {
      return this.taxInFlight;
    }

    this.taxInFlight = (async () => {
      const existing = await this.prisma.restaurantSettings.findUnique({ where: { id: 'default' } });
      const data =
        existing ??
        (await this.prisma.restaurantSettings.create({
          data: { id: 'default', ...DEFAULT_TAX_RULES },
        }));
      this.taxCache = { data, expiresAt: Date.now() + 60_000 };
      return data;
    })().finally(() => {
      this.taxInFlight = null;
    });

    return this.taxInFlight;
  }

  async getShowcase(placement?: 'HERO' | 'GALLERY') {
    const now = Date.now();
    const key = placement || 'ALL';
    const cached = this.showcaseCache.get(key);
    if (cached && now < cached.expiresAt) {
      return cached.data;
    }
    const existingPromise = this.showcaseInFlight.get(key);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = this.prisma.showcaseCard
      .findMany({
        where: {
          isActive: true,
          ...(placement ? { placement } : {}),
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      })
      .then((data) => {
        this.showcaseCache.set(key, { data, expiresAt: Date.now() + 30_000 });
        return data;
      })
      .finally(() => {
        this.showcaseInFlight.delete(key);
      });

    this.showcaseInFlight.set(key, promise);
    return promise;
  }
}
