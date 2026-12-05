import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  BadRequestException,
} from '@nestjs/common';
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
    const apiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();
    this.modelName =
      this.configService.get<string>('GEMINI_MODEL')?.trim() ||
      'gemini-3.8-flash';

    if (apiKey && apiKey.length > 0) {
      try {
        this.aiClient = new GoogleGenAI({
          apiKey,
          httpOptions: { timeout: 14_000 },
        });
        this.logger.log(
          `GeminiProvider initialized with model: ${this.modelName}`,
        );
      } catch (err) {
        this.logger.error(
          `Failed to initialize GoogleGenAI client: ${this.formatError(err)}`,
        );
      }
    } else {
      this.logger.warn(
        'GEMINI_API_KEY is not configured. GeminiProvider is in fallback mode.',
      );
    }
  }

  private formatError(error: unknown): string {
    if (!error || typeof error !== 'object') {
      return String(error ?? 'unknown error');
    }
    const errObj = error as {
      status?: number;
      code?: string | number;
      message?: string;
      error?: { code?: number; status?: string; message?: string };
    };
    const status = errObj.status ?? errObj.error?.code ?? errObj.code;
    const rawMessage =
      errObj.message || errObj.error?.message || JSON.stringify(errObj);
    const sanitized = String(rawMessage)
      .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
      .replace(/\s+/g, ' ')
      .slice(0, 400);
    return status ? `[status=${status}] ${sanitized}` : sanitized;
  }

  private buildRequestConfig(
    options: Pick<
      GenerateStructuredTextOptions,
      'systemInstruction' | 'jsonSchema' | 'temperature'
    >,
    defaultTemperature: number,
  ): Record<string, unknown> {
    const config: Record<string, unknown> = {
      systemInstruction: options.systemInstruction,
      responseMimeType: 'application/json',
      temperature: options.temperature ?? defaultTemperature,
    };
    if (options.jsonSchema !== undefined) {
      config.responseSchema = options.jsonSchema;
    }
    return config;
  }

  private isRetryableModelError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }
    const errObj = error as {
      name?: string;
      status?: number;
      message?: string;
      error?: { code?: number; message?: string };
    };
    const status = errObj.status ?? errObj.error?.code;
    if (
      status === 404 ||
      status === 429 ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504
    ) {
      return true;
    }
    if (errObj.name === 'AbortError' || errObj.name === 'TimeoutError') {
      return true;
    }
    const msg = String(
      errObj.message ?? errObj.error?.message ?? '',
    ).toLowerCase();
    return (
      msg.includes('timed out') ||
      msg.includes('timeout') ||
      msg.includes('etimedout') ||
      msg.includes('unavailable') ||
      msg.includes('high demand') ||
      msg.includes('overloaded') ||
      msg.includes('503')
    );
  }

  private async generateWithFallback(
    contents: unknown,
    config: Record<string, unknown>,
  ): Promise<{ response: any; modelUsed: string }> {
    const candidates = Array.from(
      new Set([
        this.modelName,
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
        'gemini-2.5-flash',
      ]),
    );
    let lastError: unknown;

    for (const model of candidates) {
      try {
        const response = await this.aiClient!.models.generateContent({
          model,
          contents: contents as any,
          config,
        });
        return { response, modelUsed: model };
      } catch (err) {
        lastError = err;
        if (!this.isRetryableModelError(err)) {
          throw err;
        }
        this.logger.warn(
          `Gemini model ${model} failed (${this.formatError(err)}), trying fallback`,
        );
      }
    }

    throw lastError;
  }

  async generateStructuredText<T = any>(
    options: GenerateStructuredTextOptions,
  ): Promise<LlmResponse<T>> {
    if (!this.aiClient) {
      throw new ServiceUnavailableException(
        'AI Provider is not configured (missing API Key)',
      );
    }

    const startTime = Date.now();
    try {
      const config = this.buildRequestConfig(options, 0.2);
      const { response, modelUsed } = await this.generateWithFallback(
        options.prompt,
        config,
      );

      const durationMs = Date.now() - startTime;
      const rawText = response.text || '{}';
      let parsedData: T;

      try {
        parsedData = JSON.parse(rawText) as T;
      } catch (e) {
        this.logger.error(
          `Failed to parse structured JSON from Gemini: ${rawText}`,
        );
        throw new BadRequestException(
          'AI provider returned malformed JSON payload',
        );
      }

      return {
        data: parsedData,
        rawText,
        promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
        responseTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
        durationMs,
        modelName: modelUsed,
      };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      this.logger.error(
        `Gemini generateContent error (${this.modelName}): ${this.formatError(error)}`,
      );
      throw new ServiceUnavailableException(
        'AI text generation service encountered an error',
      );
    }
  }

  async analyzeImage<T = any>(
    options: VisionAnalysisOptions,
  ): Promise<LlmResponse<T>> {
    if (!this.aiClient) {
      throw new ServiceUnavailableException(
        'AI Provider is not configured (missing API Key)',
      );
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

      const config = this.buildRequestConfig(options, 0.1);
      const { response, modelUsed } = await this.generateWithFallback(
        [options.prompt, imagePart],
        config,
      );

      const durationMs = Date.now() - startTime;
      const rawText = response.text || '{}';
      let parsedData: T;

      try {
        parsedData = JSON.parse(rawText) as T;
      } catch (e) {
        this.logger.error(
          `Failed to parse structured JSON from Gemini vision: ${rawText}`,
        );
        throw new BadRequestException(
          'AI provider returned malformed JSON payload',
        );
      }

      return {
        data: parsedData,
        rawText,
        promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
        responseTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
        durationMs,
        modelName: modelUsed,
      };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      this.logger.error(
        `Gemini vision analyzeImage error (${this.modelName}): ${this.formatError(error)}`,
      );
      throw new ServiceUnavailableException(
        'AI image analysis service encountered an error',
      );
    }
  }
}
