export type AiTaskType =
  | 'WORKOUT_COACH'
  | 'MEAL_VISION'
  | 'VOICE_PARSE'
  | 'FOUNDATION_TEST'
  | 'MEAL_PLAN'
  | 'MEAL_SLOT_SUBSTITUTE'
  | 'WORKOUT_ASSIST'
  | 'COACH_CHAT'
  | 'WEEKLY_SUMMARY'
  | 'TRANSFORMATION_RATIONALE';

export interface GenerateStructuredTextOptions {
  prompt: string;
  systemInstruction?: string;
  jsonSchema?: Record<string, any>;
  taskType?: AiTaskType;
  temperature?: number;
}

export interface VisionAnalysisOptions {
  imageBuffer: Buffer;
  mimeType: string;
  prompt: string;
  systemInstruction?: string;
  jsonSchema?: Record<string, any>;
  temperature?: number;
}

export interface LlmResponse<T = any> {
  data: T;
  rawText: string;
  promptTokens: number;
  responseTokens: number;
  durationMs: number;
  modelName?: string;
}

export abstract class LlmProvider {
  abstract generateStructuredText<T = any>(
    options: GenerateStructuredTextOptions,
  ): Promise<LlmResponse<T>>;

  abstract analyzeImage<T = any>(
    options: VisionAnalysisOptions,
  ): Promise<LlmResponse<T>>;
}
