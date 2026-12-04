import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import {
  ActivityLevel,
  ExperienceLevel,
  TrainingEnvironment,
  TransformationGoalType,
} from '@prisma/client';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { IdempotencyService } from '../common/services/idempotency.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CompleteOnboardingDto, UpdateProfileDto } from './dto/users.dto';

describe('UsersController', () => {
  let controller: UsersController;
  let usersServiceMock: jest.Mocked<Partial<UsersService>>;
  let idempotencyServiceMock: jest.Mocked<Partial<IdempotencyService>>;

  const validationPipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  beforeEach(async () => {
    usersServiceMock = {
      getProfile: jest.fn().mockResolvedValue({ user: { id: 'u1' } }),
      updateProfile: jest.fn().mockResolvedValue({ user: { id: 'u1' } }),
      completeOnboarding: jest.fn().mockResolvedValue({ user: { id: 'u1', onboardingCompleted: true } }),
      getGoals: jest.fn().mockResolvedValue({ activeGoal: null }),
      updateGoals: jest.fn().mockResolvedValue({ activeGoal: { id: 'g1' } }),
    };

    idempotencyServiceMock = {
      processIdempotentOperation: jest.fn(async (_u, _k, _op, _payload, fn) => fn()),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: usersServiceMock },
        { provide: IdempotencyService, useValue: idempotencyServiceMock },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('enforces JwtAuthGuard at controller class level', () => {
    const guards = Reflect.getMetadata('__guards__', UsersController);
    expect(guards).toContain(JwtAuthGuard);
  });

  it('delegates completeOnboarding through IdempotencyService with userId from JWT', async () => {
    const dto: CompleteOnboardingDto = {
      age: 28,
      heightCm: 175,
      currentWeightKg: 82,
      targetWeightKg: 75,
      activityLevel: ActivityLevel.MODERATELY_ACTIVE,
      experienceLevel: ExperienceLevel.BEGINNER,
      trainingEnvironment: TrainingEnvironment.GYM,
      goalType: TransformationGoalType.FAT_LOSS,
    };

    await controller.completeOnboarding('user-from-jwt', dto, 'idem-key-1');

    expect(idempotencyServiceMock.processIdempotentOperation).toHaveBeenCalledWith(
      'user-from-jwt',
      'idem-key-1',
      'COMPLETE_ONBOARDING',
      dto,
      expect.any(Function),
    );
    expect(usersServiceMock.completeOnboarding).toHaveBeenCalledWith('user-from-jwt', dto);
  });

  describe('DTO ValidationPipe security checks', () => {
    it('rejects role, planTier, and userId in UpdateProfileDto (forbidNonWhitelisted)', async () => {
      await expect(
        validationPipe.transform(
          { currentWeightKg: 80, role: 'ADMIN', planTier: 'PRO' },
          { type: 'body', metatype: UpdateProfileDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        validationPipe.transform(
          { userId: 'another-user-id' },
          { type: 'body', metatype: UpdateProfileDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects NaN, age < 13, and invalid wakeTime in CompleteOnboardingDto', async () => {
      await expect(
        validationPipe.transform(
          {
            age: 12,
            heightCm: 175,
            currentWeightKg: Number.NaN,
            targetWeightKg: 75,
            activityLevel: ActivityLevel.MODERATELY_ACTIVE,
            experienceLevel: ExperienceLevel.BEGINNER,
            trainingEnvironment: TrainingEnvironment.GYM,
            goalType: TransformationGoalType.FAT_LOSS,
            wakeTime: '25:99',
          },
          { type: 'body', metatype: CompleteOnboardingDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
