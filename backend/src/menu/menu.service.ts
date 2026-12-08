import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  getMenu() {
    return this.prisma.menuCategory.findMany({
      where: { isActive: true, items: { some: { isActive: true } } },
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          where: { isActive: true, isAvailable: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          select: { id: true, name: true, description: true, currentPricePaise: true, dietaryTags: true, imageUrl: true },
        },
      },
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
