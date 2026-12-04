import {
  IsEmail,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ example: 'password123', minLength: 6 })
  @IsString()
  @MinLength(6)
  @IsNotEmpty()
  password!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ example: 'password123' })
  @IsString()
  @IsNotEmpty()
  password!: string;
}

export class RefreshDto {
  @ApiProperty({ example: 'some-refresh-token' })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

export class GoogleAuthDto {
  @ApiProperty({ description: 'Verified Google OIDC ID token' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  idToken!: string;
}

export class VerifyChallengeDto {
  @ApiProperty({ description: 'Verification challenge UUID returned by register/login/google' })
  @IsUUID()
  challengeId!: string;

  @ApiProperty({ example: '482913', description: '6-digit verification code sent by email' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be a 6-digit numeric verification code' })
  code!: string;
}

export class ResendChallengeDto {
  @ApiProperty({ description: 'Verification challenge UUID to resend' })
  @IsUUID()
  challengeId!: string;
}
