import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AiService } from './ai.service';
import { AiTestGenerationDto } from './dto/ai-test-generation.dto';
import { MealAnalysisResponseDto } from './dto/meal-analysis.dto';
import {
  WorkoutCoachRequestDto,
  WorkoutRecommendationResponseDto,
} from './dto/workout-coach.dto';

@ApiTags('AI')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ThrottlerGuard)
@Controller('api/v1/ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @ApiOperation({ summary: 'Generate a personalized AI workout recommendation' })
  @ApiResponse({ status: 200, description: 'Workout recommendation generated', type: WorkoutRecommendationResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid request body or validation failure' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('workout/coach')
  async generateWorkoutRecommendation(
    @CurrentUser('id') userId: string,
    @Body() dto: WorkoutCoachRequestDto,
  ) {
    return this.aiService.generateWorkoutRecommendation(userId, dto);
  }

  @ApiOperation({ summary: 'Analyze a meal photograph for nutritional estimation' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        image: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Meal analysis completed', type: MealAnalysisResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid or missing image file' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('nutrition/analyze-meal')
  @UseInterceptors(FileInterceptor('image'))
  async analyzeMealPhoto(
    @CurrentUser('id') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Image file is required');
    }

    return this.aiService.analyzeMealPhoto(
      userId,
      file.buffer,
      file.mimetype,
    );
  }

  @ApiOperation({ summary: 'Get AI engine operational status and provider details' })
  @ApiResponse({ status: 200, description: 'AI Status returned' })
  @Get('status')
  getStatus() {
    return this.aiService.getStatus();
  }

  @ApiOperation({ summary: 'Test foundation structured text generation' })
  @ApiResponse({ status: 200, description: 'Structured text response returned' })
  @ApiResponse({ status: 400, description: 'Invalid prompt format' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('test-generation')
  async testGeneration(
    @CurrentUser('id') userId: string,
    @Body() dto: AiTestGenerationDto,
  ) {
    const result = await this.aiService.generateStructuredText(
      userId,
      'FOUNDATION_TEST',
      {
        prompt: dto.prompt,
        systemInstruction: 'Respond as a helpful health assistant in structured JSON.',
      },
    );

    return {
      status: 'success',
      data: result.data,
      metrics: {
        promptTokens: result.promptTokens,
        responseTokens: result.responseTokens,
        durationMs: result.durationMs,
      },
    };
  }

  @ApiOperation({ summary: 'Get AI usage logs for authenticated user' })
  @ApiResponse({ status: 200, description: 'AI usage logs returned' })
  @Get('usage')
  getUserUsageLogs(@CurrentUser('id') userId: string) {
    return this.aiService.getUserUsageLogs(userId);
  }
}
