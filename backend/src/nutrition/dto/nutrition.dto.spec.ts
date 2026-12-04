import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateMealDto,
  CreateWaterLogDto,
  DateQueryDto,
} from './nutrition.dto';
import { MealType } from '../../foods/domain/food.types';

describe('Nutrition DTO Validation', () => {
  it('accepts all 6 canonical MealType values and rejects invalid mealType or empty foods', async () => {
    for (const mealType of Object.values(MealType)) {
      const validDto = plainToInstance(CreateMealDto, {
        mealType,
        timestamp: '2026-08-12T08:00:00.000Z',
        foods: [
          {
            name: 'Idli',
            calories: 130,
            protein: 4.2,
            carbs: 27,
            fat: 0.4,
            servingSize: 40,
            servingUnit: 'g',
          },
        ],
      });
      const errs = await validate(validDto);
      expect(errs).toHaveLength(0);
    }

    const invalidDto = plainToInstance(CreateMealDto, {
      mealType: 'MIDNIGHT_PIZZA',
      timestamp: '2026-08-12T08:00:00.000Z',
      foods: [],
    });
    const errors = await validate(invalidDto);
    const props = errors.map((e) => e.property);
    expect(props).toContain('mealType');
    expect(props).toContain('foods');
  });

  it('rejects NaN, Infinity, servingSize <= 0, and > 50 foods', async () => {
    const oversizedFoods = Array.from({ length: 51 }, (_, i) => ({
      name: `Food ${i}`,
      calories: 100,
      protein: 5,
      carbs: 10,
      fat: 2,
      servingSize: 10,
      servingUnit: 'g',
    }));

    const dto = plainToInstance(CreateMealDto, {
      mealType: MealType.LUNCH,
      timestamp: '2026-08-12T12:00:00.000Z',
      foods: oversizedFoods,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'foods')).toBe(true);

    const nanFoodDto = plainToInstance(CreateMealDto, {
      mealType: MealType.DINNER,
      timestamp: '2026-08-12T19:00:00.000Z',
      foods: [
        {
          name: 'Bad Food',
          calories: Number.POSITIVE_INFINITY,
          protein: 5,
          carbs: 10,
          fat: 2,
          servingSize: 0,
          servingUnit: 'g',
        },
      ],
    });
    const nanErrors = await validate(nanFoodDto);
    expect(nanErrors.length).toBeGreaterThan(0);
  });

  it('validates DateQueryDto and CreateWaterLogDto integer bounds', async () => {
    const emptyDate = plainToInstance(DateQueryDto, { date: '' });
    expect((await validate(emptyDate)).length).toBeGreaterThan(0);

    const badWater = plainToInstance(CreateWaterLogDto, {
      amount: 10001,
      unit: 'ml',
      timestamp: '2026-08-12T10:00:00.000Z',
    });
    expect((await validate(badWater)).length).toBeGreaterThan(0);
  });
});
