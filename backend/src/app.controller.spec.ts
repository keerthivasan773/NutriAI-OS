import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma/prisma.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
          },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return API operational banner', () => {
      expect(appController.getHello()).toBe('NutriAI OS API operational');
    });

    it('should return ok health and DB readiness', async () => {
      expect(appController.getHealth().status).toBe('ok');
      const readiness = await appController.getReadiness();
      expect(readiness.status).toBe('ready');
    });
  });
});
