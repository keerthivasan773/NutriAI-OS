import {
  Controller,
  Post,
  Body,
  UseGuards,
  HttpCode,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService, ClientMetadata } from './auth.service';
import {
  RegisterDto,
  LoginDto,
  RefreshDto,
  GoogleAuthDto,
  VerifyChallengeDto,
  ResendChallengeDto,
} from './dto/auth.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Auth')
@UseGuards(ThrottlerGuard)
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private extractClientMeta(req: Request): ClientMetadata {
    const rawUa = req.headers['user-agent'];
    return {
      ip: req.ip || req.socket?.remoteAddress,
      userAgent: Array.isArray(rawUa) ? rawUa[0] : rawUa,
    };
  }

  @ApiOperation({ summary: 'Register a new user and issue email OTP verification challenge' })
  @ApiResponse({ status: 201, description: 'Verification challenge issued' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @ApiOperation({ summary: 'Authenticate email/password credentials and issue email OTP verification challenge' })
  @ApiResponse({ status: 200, description: 'Verification challenge issued' })
  @ApiResponse({ status: 423, description: 'Account temporarily locked after repeated failures' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @ApiOperation({ summary: 'Authenticate or register using Google OIDC ID token and issue email OTP verification challenge' })
  @ApiResponse({ status: 200, description: 'Verification challenge issued for Google signup/signin' })
  @ApiResponse({ status: 401, description: 'Invalid, unverified, or deleted Google account' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(200)
  @Post('google')
  googleAuth(@Body() dto: GoogleAuthDto) {
    return this.authService.authenticateWithGoogle(dto.idToken);
  }

  @ApiOperation({ summary: 'Verify 6-digit OTP challenge and issue access + refresh tokens' })
  @ApiResponse({ status: 200, description: 'Challenge verified and session tokens issued' })
  @ApiResponse({ status: 401, description: 'Invalid, expired, consumed, or locked challenge' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(200)
  @Post('verify-challenge')
  verifyChallenge(@Body() dto: VerifyChallengeDto, @Req() req: Request) {
    return this.authService.verifyChallenge(dto, this.extractClientMeta(req));
  }

  @ApiOperation({ summary: 'Resend 6-digit verification code after cooldown' })
  @ApiResponse({ status: 200, description: 'Fresh verification code dispatched' })
  @ApiResponse({ status: 429, description: 'Cooldown active or max resend limit reached' })
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(200)
  @Post('resend-challenge')
  resendChallenge(@Body() dto: ResendChallengeDto) {
    return this.authService.resendChallenge(dto);
  }

  @ApiOperation({ summary: 'Refresh Tokens' })
  @ApiResponse({ status: 200, description: 'Tokens refreshed' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @HttpCode(200)
  @Post('refresh')
  refresh(@Body() dto: RefreshDto, @Req() req: Request) {
    return this.authService.refreshTokens(dto.refreshToken, this.extractClientMeta(req));
  }

  @ApiOperation({ summary: 'Logout current refresh token' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiResponse({ status: 204, description: 'Logged out successfully' })
  @HttpCode(204)
  @Post('logout')
  async logout(@CurrentUser('id') userId: string, @Body() dto: RefreshDto) {
    await this.authService.logout(userId, dto.refreshToken);
    return;
  }

  @ApiOperation({ summary: 'Revoke all active refresh sessions for authenticated user' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiResponse({ status: 204, description: 'All active sessions revoked' })
  @HttpCode(204)
  @Post('logout-all')
  async logoutAll(@CurrentUser('id') userId: string) {
    await this.authService.logoutAll(userId);
    return;
  }
}
