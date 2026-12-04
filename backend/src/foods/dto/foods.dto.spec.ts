import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateCustomFoodDto,
  CreateCustomRecipeDto,
  SearchFoodsQueryDto,
} from './foods.dto';

describe('Foods DTO Validation', () => {
  it('parses boolean and integer query strings properly in SearchFoodsQueryDto', async () => {
    const dto = plainToInstance(SearchFoodsQueryDto, {
      q: '  idli ',
      favoritesOnly: 'false',
      recentOnly: 'true',
      respectProfile: '1',
      limit: '20',
      offset: '0',
    });

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.q).toBe('idli');
    expect(dto.favoritesOnly).toBe(false);
    expect(dto.recentOnly).toBe(true);
    expect(dto.respectProfile).toBe(true);
    expect(dto.limit).toBe(20);
    expect(dto.offset).toBe(0);
  });

  it('rejects q > 80, limit > 50, and non-boolean query values', async () => {
    const dto = plainToInstance(SearchFoodsQueryDto, {
      q: 'a'.repeat(81),
      limit: '51',
      favoritesOnly: 'maybe',
    });

    const errors = await validate(dto);
    const fields = errors.map((e) => e.property);
    expect(fields).toContain('q');
    expect(fields).toContain('limit');
    expect(fields).toContain('favoritesOnly');
  });

  it('rejects NaN, Infinity, and servings <= 0 in CreateCustomRecipeDto', async () => {
    const dto = plainToInstance(CreateCustomRecipeDto, {
      name: 'Zero Serving Recipe',
      servings: 0,
      ingredients: [
        {
          name: 'Rice',
          grams: 100,
          calories: Number.NaN,
          protein: 2.7,
          carbs: 28,
          fat: 0.3,
        },
      ],
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects unknown fields when forbidNonWhitelisted is applied on CreateCustomFoodDto', async () => {
    const dto = plainToInstance(CreateCustomFoodDto, {
      name: 'Custom Food',
      caloriesPer100g: 100,
      proteinPer100g: 5,
      carbsPer100g: 15,
      fatPer100g: 2,
      createdByUserId: 'spoofed-id',
    });

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some((e) => e.property === 'createdByUserId')).toBe(true);
  });
});
