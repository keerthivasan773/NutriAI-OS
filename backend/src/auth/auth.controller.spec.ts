import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RegisterDto } from './dto/auth.dto';

describe('AuthController', () => {
  let controller: AuthController;
  let authServiceMock: jest.Mocked<Partial<AuthService>>;

  const validationPipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  beforeEach(async () => {
    authServiceMock = {
      register: jest.fn().mockResolvedValue({ data: {} }),
      login: jest.fn().mockResolvedValue({ data: {} }),
      refreshTokens: jest.fn().mockResolvedValue({ data: {} }),
      logout: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 20 }])],
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authServiceMock }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('applies ThrottlerGuard at controller level and JwtAuthGuard on logout', () => {
    const controllerGuards = Reflect.getMetadata('__guards__', AuthController);
    const logoutGuards = Reflect.getMetadata('__guards__', AuthController.prototype.logout);

    expect(controllerGuards).toContain(ThrottlerGuard);
    expect(logoutGuards).toContain(JwtAuthGuard);
  });

  it('forwards authenticated userId to authService.logout (BOLA prevention)', async () => {
    await controller.logout('user-1', { refreshToken: 'rt-123' });
    expect(authServiceMock.logout).toHaveBeenCalledWith('user-1', 'rt-123');
  });

  it('rejects role and planTier on RegisterDto via ValidationPipe', async () => {
    await expect(
      validationPipe.transform(
        {
          name: 'Alex',
          email: 'alex@example.com',
          password: 'password123',
          role: 'ADMIN',
        },
        { type: 'body', metatype: RegisterDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      validationPipe.transform(
        {
          name: 'Alex',
          email: 'alex@example.com',
          password: 'password123',
          planTier: 'PRO',
        },
        { type: 'body', metatype: RegisterDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
