import { Injectable, Logger, ServiceUnavailableException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import {
  LlmProvider,
  GenerateStructuredTextOptions,
  VisionAnalysisOptions,
  LlmResponse,
} from './llm.provider';

@Injectable()
export class GeminiProvider implements LlmProvider {
  private readonly logger = new Logger(GeminiProvider.name);
  private aiClient: GoogleGenAI | null = null;
  private readonly modelName: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    this.modelName = this.configService.get<string>('GEMINI_MODEL') || 'gemini-2.5-flash';

    if (apiKey && apiKey.trim().length > 0) {
      try {
        this.aiClient = new GoogleGenAI({ apiKey });
        this.logger.log(`GeminiProvider initialized with model: ${this.modelName}`);
      } catch (err) {
        this.logger.error('Failed to initialize GoogleGenAI client', err);
      }
    } else {
      this.logger.warn('GEMINI_API_KEY is not configured. GeminiProvider is in fallback mode.');
    }
  }

  async generateStructuredText<T = any>(
    options: GenerateStructuredTextOptions,
  ): Promise<LlmResponse<T>> {
    if (!this.aiClient) {
      throw new ServiceUnavailableException('AI Provider is not configured (missing API Key)');
    }

    const startTime = Date.now();
    try {
      const response = await this.aiClient.models.generateContent({
        model: this.modelName,
        contents: options.prompt,
        config: {
          systemInstruction: options.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: options.jsonSchema,
          temperature: options.temperature ?? 0.2,
        },
      });

      const durationMs = Date.now() - startTime;
      const rawText = response.text || '{}';
      let parsedData: T;

      try {
        parsedData = JSON.parse(rawText) as T;
      } catch (e) {
        this.logger.error(`Failed to parse structured JSON from Gemini: ${rawText}`);
        throw new BadRequestException('AI provider returned malformed JSON payload');
      }

      return {
        data: parsedData,
        rawText,
        promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
        responseTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
        durationMs,
        modelName: this.modelName,
      };
    } catch (error: any) {
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) {
        throw error;
      }
      this.logger.error('Gemini generateContent error:', error.message || error);
      throw new ServiceUnavailableException('AI text generation service encountered an error');
    }
  }

  async analyzeImage<T = any>(
    options: VisionAnalysisOptions,
  ): Promise<LlmResponse<T>> {
    if (!this.aiClient) {
      throw new ServiceUnavailableException('AI Provider is not configured (missing API Key)');
    }

    const startTime = Date.now();
    try {
      const base64Data = options.imageBuffer.toString('base64');
      const imagePart = {
        inlineData: {
          data: base64Data,
          mimeType: options.mimeType,
        },
      };

      const response = await this.aiClient.models.generateContent({
        model: this.modelName,
        contents: [options.prompt, imagePart],
        config: {
          systemInstruction: options.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: options.jsonSchema,
          temperature: options.temperature ?? 0.1,
        },
      });

      const durationMs = Date.now() - startTime;
      const rawText = response.text || '{}';
      let parsedData: T;

      try {
        parsedData = JSON.parse(rawText) as T;
      } catch (e) {
        this.logger.error(`Failed to parse structured JSON from Gemini vision: ${rawText}`);
        throw new BadRequestException('AI provider returned malformed JSON payload');
      }

      return {
        data: parsedData,
        rawText,
        promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
        responseTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
        durationMs,
        modelName: this.modelName,
      };
    } catch (error: any) {
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) {
        throw error;
      }
      this.logger.error('Gemini vision analyzeImage error:', error.message || error);
      throw new ServiceUnavailableException('AI image analysis service encountered an error');
    }
  }
}
