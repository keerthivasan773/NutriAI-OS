import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FOOD_CATALOG_SEED } from './data/food-catalog.seed';

const PACKAGED_BARCODES_BY_SEED_KEY: Record<
  string,
  { barcode: string; brandName: string }
> = {
  'paneer-raw': { barcode: '8901430000101', brandName: 'Amul' },
  'plain-curd-dahi': { barcode: '8901262150114', brandName: 'Amul' },
  'whey-protein-isolate': { barcode: '8906067020014', brandName: 'MuscleBlaze' },
  'greek-yogurt-nonfat': { barcode: '8904279600112', brandName: 'Epigamia' },
  'rolled-oats-dry': { barcode: '8901491100205', brandName: 'Quaker' },
  'natural-peanut-butter': { barcode: '8906110260031', brandName: 'Pintola' },
  'whole-wheat-bread': { barcode: '8901063140128', brandName: 'Britannia' },
  'unsweetened-soy-milk': { barcode: '8908005470019', brandName: 'Sofit' },
};

@Injectable()
export class FoodsSeedService implements OnModuleInit {
  private readonly logger = new Logger(FoodsSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    if (
      process.env.NODE_ENV === 'test' ||
      process.env.AUTO_SEED_FOOD_CATALOG === 'false'
    ) {
      return;
    }

    try {
      await this.seedFoodCatalog();
    } catch (error) {
      this.logger.error(
        'Food catalog seed failed during module initialization',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async seedFoodCatalog(): Promise<number> {
    let seededCount = 0;
    const CHUNK_SIZE = 8;

    for (let i = 0; i < FOOD_CATALOG_SEED.length; i += CHUNK_SIZE) {
      const batch = FOOD_CATALOG_SEED.slice(i, i + CHUNK_SIZE);
      await Promise.all(
        batch.map((item) => {
          const packaged = PACKAGED_BARCODES_BY_SEED_KEY[item.seedKey];
          const payload = {
            createdByUserId: null,
            name: item.name,
            aliases: item.aliases,
            cuisine: item.cuisine,
            category: item.category,
            barcode: packaged?.barcode ?? null,
            barcodeSource: packaged ? 'SEED_PACKAGED' : null,
            brandName: packaged?.brandName ?? null,
            caloriesPer100g: item.caloriesPer100g,
            proteinPer100g: item.proteinPer100g,
            carbsPer100g: item.carbsPer100g,
            fatPer100g: item.fatPer100g,
            fiberPer100g: item.fiberPer100g,
            sugarPer100g: item.sugarPer100g,
            sodiumMgPer100g: item.sodiumMgPer100g,
            allergens: [...item.allergens],
            dietaryTags: [...item.dietaryTags],
            commonServings: item.commonServings as unknown as Prisma.InputJsonValue,
            isVerified: item.isVerified,
          };

          return this.prisma.foodCatalogItem.upsert({
            where: { seedKey: item.seedKey },
            update: payload,
            create: {
              seedKey: item.seedKey,
              ...payload,
            },
          });
        }),
      );
      seededCount += batch.length;
    }

    this.logger.log(`Seeded/verified ${seededCount} global food catalog items`);
    return seededCount;
  }
}
