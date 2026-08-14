export interface GenerateStructuredTextOptions {
  prompt: string;
  systemInstruction?: string;
  jsonSchema?: Record<string, any>;
}

export interface VisionAnalysisOptions {
  imageBuffer: Buffer;
  mimeType: string;
  prompt: string;
  systemInstruction?: string;
  jsonSchema?: Record<string, any>;
}

export interface LlmResponse<T = any> {
  data: T;
  rawText: string;
  promptTokens: number;
  responseTokens: number;
  durationMs: number;
}

export abstract class LlmProvider {
  abstract generateStructuredText<T = any>(
    options: GenerateStructuredTextOptions,
  ): Promise<LlmResponse<T>>;

  abstract analyzeImage<T = any>(
    options: VisionAnalysisOptions,
  ): Promise<LlmResponse<T>>;
}
