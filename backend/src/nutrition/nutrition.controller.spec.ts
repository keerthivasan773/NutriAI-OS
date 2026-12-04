import { Test, TestingModule } from '@nestjs/testing';
import { IdempotencyService } from '../common/services/idempotency.service';
import { NutritionController } from './nutrition.controller';
import { NutritionService } from './nutrition.service';

describe('NutritionController', () => {
  let controller: NutritionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NutritionController],
      providers: [
        { provide: NutritionService, useValue: {} },
        { provide: IdempotencyService, useValue: {} },
      ],
    }).compile();

    controller = module.get<NutritionController>(NutritionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
