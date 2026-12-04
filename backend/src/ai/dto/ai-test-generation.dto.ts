import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AiTestGenerationDto {
  @ApiProperty({ example: 'Generate a healthy breakfast idea with high protein' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  prompt: string;
}
