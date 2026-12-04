import { ConfigModule, ConfigService } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../email/email.module';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    UsersModule,
    PrismaModule,
    EmailModule,
    PassportModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 20,
      },
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        const secret = configService.get<string>('JWT_ACCESS_SECRET');
        const isProduction = configService.get<string>('NODE_ENV') === 'production';

        if (!secret || (isProduction && secret.length < 32)) {
          throw new Error(
            'JWT_ACCESS_SECRET must be configured and at least 32 characters in production',
          );
        }

        return {
          secret,
          signOptions: {
            algorithm: 'HS256',
            issuer: configService.get<string>('JWT_ISSUER') || 'nutriai-os-api',
            audience: configService.get<string>('JWT_AUDIENCE') || 'nutriai-os-web',
            expiresIn: (configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m') as any,
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  providers: [AuthService, JwtStrategy],
  controllers: [AuthController],
})
export class AuthModule {}
