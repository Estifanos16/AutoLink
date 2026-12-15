// AutoLink development seed – Package 1
// Idempotent: safe to run multiple times (upserts on unique keys).
// Contains no real personal data and no user accounts.

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const BRANDS: { name: string; models: string[] }[] = [
  {
    name: 'Toyota',
    models: ['Corolla', 'Camry', 'Hilux', 'Land Cruiser', 'RAV4'],
  },
  {
    name: 'Hyundai',
    models: ['Accent', 'Elantra', 'Tucson', 'Santa Fe', 'H-1'],
  },
  {
    name: 'Kia',
    models: ['Picanto', 'Rio', 'Sportage', 'Sorento', 'K2700'],
  },
  {
    name: 'Isuzu',
    models: ['D-Max', 'N-Series', ' NPR'],
  },
  {
    name: 'Mercedes-Benz',
    models: ['C-Class', 'E-Class', 'Sprinter'],
  },
];

const GUIDES: {
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: string;
}[] = [
  {
    slug: 'check-engine-oil',
    title: 'How to Check Your Engine Oil',
    summary: 'A quick guide to checking engine oil level and condition.',
    content:
      'Park on level ground, wait for the engine to cool, pull the dipstick, wipe it clean, reinsert fully, then read the level. Oil should sit between the MIN and MAX marks. Top up if needed and check again.',
    category: 'maintenance',
  },
  {
    slug: 'tire-pressure-basics',
    title: 'Tire Pressure Basics',
    summary: 'Why correct tire pressure matters and how to check it.',
    content:
      'Check tire pressure monthly and before long trips, when tires are cold. Use the pressure listed on the driver door placard or owner manual. Under-inflated tires wear faster and reduce fuel efficiency.',
    category: 'maintenance',
  },
  {
    slug: 'warning-lights-guide',
    title: 'Dashboard Warning Lights Explained',
    summary: 'What common dashboard warning lights mean and when to stop.',
    content:
      'Red warning lights (oil pressure, temperature, battery) mean stop safely as soon as possible. Amber lights indicate a fault to check soon. Consult your owner manual for vehicle-specific meanings.',
    category: 'troubleshooting',
  },
];

async function main(): Promise<void> {
  for (const brand of BRANDS) {
    const created = await prisma.vehicleBrand.upsert({
      where: { name: brand.name },
      update: {},
      create: { name: brand.name },
    });

    for (const modelName of brand.models) {
      await prisma.vehicleModel.upsert({
        where: {
          brandId_name: { brandId: created.id, name: modelName },
        },
        update: {},
        create: { name: modelName, brandId: created.id },
      });
    }
  }

  for (const guide of GUIDES) {
    await prisma.guide.upsert({
      where: { slug: guide.slug },
      update: {},
      create: {
        slug: guide.slug,
        title: guide.title,
        summary: guide.summary,
        content: guide.content,
        category: guide.category,
        isPublished: true,
        publishedAt: new Date(),
      },
    });
  }

  const brands = await prisma.vehicleBrand.count();
  const models = await prisma.vehicleModel.count();
  const guides = await prisma.guide.count();
  console.log(`Seed complete: ${brands} brands, ${models} models, ${guides} guides.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
