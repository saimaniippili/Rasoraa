import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_TAX_RULES } from '../orders/billing.utils.js';

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  getMenu() {
    return this.prisma.menuCategory.findMany({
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
          },
        },
      },
    });
  }

  async getTaxConfig() {
    const existing = await this.prisma.restaurantSettings.findUnique({ where: { id: 'default' } });
    if (existing) return existing;
    return this.prisma.restaurantSettings.create({
      data: { id: 'default', ...DEFAULT_TAX_RULES },
    });
  }

  getShowcase(placement?: 'HERO' | 'GALLERY') {
    return this.prisma.showcaseCard.findMany({
      where: {
        isActive: true,
        ...(placement ? { placement } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }
}
