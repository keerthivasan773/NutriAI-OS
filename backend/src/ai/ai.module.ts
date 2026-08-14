import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '../prisma/prisma.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { GeminiProvider } from './providers/gemini.provider';
import { MockLlmProvider } from './providers/mock.provider';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 1 minute
        limit: 20,  // default max 20 requests per minute
      },
    ]),
  ],
  controllers: [AiController],
  providers: [
    AiService,
    GeminiProvider,
    MockLlmProvider,
    {
      provide: 'LLM_PROVIDER',
      useFactory: (
        configService: ConfigService,
        geminiProvider: GeminiProvider,
        mockProvider: MockLlmProvider,
      ) => {
        const useMock = configService.get<string>('USE_MOCK_AI') === 'true';
        const isTestEnv = configService.get<string>('NODE_ENV') === 'test';
        const apiKey = configService.get<string>('GEMINI_API_KEY');

        if (useMock || isTestEnv || !apiKey || apiKey.trim().length === 0) {
          return mockProvider;
        }

        return geminiProvider;
      },
      inject: [ConfigService, GeminiProvider, MockLlmProvider],
    },
  ],
  exports: [AiService, 'LLM_PROVIDER'],
})
export class AiModule {}
