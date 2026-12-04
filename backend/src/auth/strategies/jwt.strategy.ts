import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../../users/users.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    const secret = configService.get<string>('JWT_ACCESS_SECRET');
    const isProduction = configService.get<string>('NODE_ENV') === 'production';

    if (!secret || (isProduction && secret.length < 32)) {
      throw new Error(
        'JWT_ACCESS_SECRET must be configured and at least 32 characters in production',
      );
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
      algorithms: ['HS256'],
      issuer: configService.get<string>('JWT_ISSUER') || 'nutriai-os-api',
      audience: configService.get<string>('JWT_AUDIENCE') || 'nutriai-os-web',
    });
  }

  async validate(payload: { sub?: string; email?: string; jti?: string }) {
    if (
      !payload?.sub ||
      !payload?.email ||
      typeof payload?.jti !== 'string' ||
      payload.jti.trim().length < 8
    ) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const user = await this.usersService.findById(payload.sub);
    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException('Account is inactive or deleted');
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      planTier: user.planTier,
    };
  }
}
