import { PrismaClient } from '@prisma/client';
import { readFile } from 'node:fs/promises';

const prisma = new PrismaClient();
const menuSource = await readFile(new URL('../../src/data/officialMenuList.ts', import.meta.url), 'utf8');
const sectionPattern = /\{ title: '([^']+)', group: '([^']+)', items: parseItems\('([^']*)'\) \}/g;
const slugify = (value) =>
  value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

try {
  const sections = [...menuSource.matchAll(sectionPattern)];
  if (sections.length === 0) throw new Error('Could not read menu sections from src/data/officialMenuList.ts');

  for (const [sortOrder, section] of sections.entries()) {
    const [, name, group, itemsSource] = section;
    const slug = slugify(name);
    const category = await prisma.menuCategory.upsert({
      where: { slug },
      create: { name, slug, group: group.toUpperCase().replaceAll('-', '_'), sortOrder },
      update: { name, group: group.toUpperCase().replaceAll('-', '_'), sortOrder, isActive: true },
    });

    for (const entry of itemsSource.split(';')) {
      if (!entry.trim()) continue;
      const separator = entry.lastIndexOf('|');
      const itemName = entry.slice(0, separator).trim();
      const pricePaise = Math.round(Number(entry.slice(separator + 1)) * 100);
      const itemSlug = slugify(name + '-' + itemName);
      const previous = await prisma.menuItem.findUnique({ where: { slug: itemSlug } });
      const item = await prisma.menuItem.upsert({
        where: { slug: itemSlug },
        create: { categoryId: category.id, name: itemName, slug: itemSlug, currentPricePaise: pricePaise },
        update: { categoryId: category.id, name: itemName, currentPricePaise: pricePaise, isActive: true, isAvailable: true },
      });

      if (!previous || previous.currentPricePaise !== pricePaise) {
        if (previous) {
          await prisma.menuPriceHistory.updateMany({
            where: { menuItemId: item.id, effectiveTo: null },
            data: { effectiveTo: new Date() },
          });
        }
        await prisma.menuPriceHistory.create({ data: { menuItemId: item.id, pricePaise } });
      }
    }
  }

  for (let number = 1; number <= 20; number += 1) {
    const code = 'T' + String(number).padStart(2, '0');
    await prisma.restaurantTable.upsert({
      where: { code },
      create: { code, displayName: 'Table ' + code },
      update: { displayName: 'Table ' + code, isActive: true },
    });
  }

  console.log('Menu categories, dishes, and 20 table QR identifiers seeded.');
} finally {
  await prisma.$disconnect();
}
