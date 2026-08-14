import { Injectable, Logger } from '@nestjs/common';
import {
  LlmProvider,
  GenerateStructuredTextOptions,
  VisionAnalysisOptions,
  LlmResponse,
} from './llm.provider';

@Injectable()
export class MockLlmProvider implements LlmProvider {
  private readonly logger = new Logger(MockLlmProvider.name);

  async generateStructuredText<T = any>(
    options: GenerateStructuredTextOptions,
  ): Promise<LlmResponse<T>> {
    this.logger.log(`MockLlmProvider generating structured text for prompt: ${options.prompt}`);

    let mockData: any;

    if (options.prompt.includes('workout') || options.prompt.includes('Coach') || options.prompt.includes('strength') || options.systemInstruction?.includes('strength and fitness coach')) {
      mockData = {
        title: 'Upper Body Strength Focus',
        summary: 'A progressive upper-body session targeting chest, back, and shoulders based on your training history.',
        focus: 'STRENGTH',
        estimatedDurationMinutes: 45,
        exercises: [
          {
            name: 'Barbell Bench Press',
            muscleGroup: 'Chest',
            equipment: 'Barbell',
            movementPattern: 'Push',
            recommendedSets: 4,
            recommendedReps: '6-8',
            targetRpe: 8.0,
            restSeconds: 120,
            reasoning: 'Selected based on your recent chest pressing volume and strength target.',
          },
          {
            name: 'Bent Over Barbell Row',
            muscleGroup: 'Back',
            equipment: 'Barbell',
            movementPattern: 'Pull',
            recommendedSets: 4,
            recommendedReps: '8-10',
            targetRpe: 8.0,
            restSeconds: 120,
            reasoning: 'Provides antagonist balance for chest pressing.',
          },
          {
            name: 'Overhead Dumbbell Press',
            muscleGroup: 'Shoulders',
            equipment: 'Dumbbell',
            movementPattern: 'Push',
            recommendedSets: 3,
            recommendedReps: '10-12',
            targetRpe: 7.5,
            restSeconds: 90,
            reasoning: 'Maintains shoulder overhead stability.',
          },
        ],
        progressionNotes: [
          'Increase weight by 2.5kg only if all sets meet target RPE.',
        ],
        safetyWarnings: [
          'Ensure thorough shoulder warm-up prior to heavy sets.',
        ],
        confidence: 0.94,
      };
    } else {
      mockData = {
        status: 'success',
        provider: 'MockLlmProvider',
        promptReceived: options.prompt,
        timestamp: new Date().toISOString(),
      };
    }

    return {
      data: mockData as T,
      rawText: JSON.stringify(mockData),
      promptTokens: 25,
      responseTokens: 85,
      durationMs: 60,
    };
  }

  async analyzeImage<T = any>(
    options: VisionAnalysisOptions,
  ): Promise<LlmResponse<T>> {
    this.logger.log(`MockLlmProvider analyzing image (${options.mimeType}, ${options.imageBuffer.length} bytes)`);

    const mockMealAnalysis: any = {
      mealName: 'Grilled Chicken Salad',
      mealType: 'LUNCH',
      foods: [
        {
          name: 'Grilled Chicken Breast',
          estimatedQuantity: 150,
          unit: 'g',
          calories: 240,
          protein: 46,
          carbs: 0,
          fat: 5,
          confidence: 0.95,
        },
        {
          name: 'Mixed Green Salad',
          estimatedQuantity: 100,
          unit: 'g',
          calories: 30,
          protein: 2,
          carbs: 5,
          fat: 0.5,
          confidence: 0.90,
        },
      ],
      totalCalories: 270,
      totalProtein: 48,
      totalCarbs: 5,
      totalFat: 5.5,
      confidence: 0.92,
      notes: 'Estimated from visible ingredients',
    };

    return {
      data: mockMealAnalysis as T,
      rawText: JSON.stringify(mockMealAnalysis),
      promptTokens: 50,
      responseTokens: 75,
      durationMs: 100,
    };
  }
}
