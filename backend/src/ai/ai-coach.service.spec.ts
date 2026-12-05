import { ConfigService } from '@nestjs/config';
import { AiCoachService } from './ai-coach.service';
import { GeminiProvider } from './providers/gemini.provider';

describe('AiCoachService & GeminiProvider hardening', () => {
  it('deletes newly created empty thread when initialMessage fails', async () => {
    const deleteMock = viOrJestFn(Promise.resolve({ id: 'thread-1' }));
    const prisma = {
      coachThread: {
        create: viOrJestFn(
          Promise.resolve({
            id: 'thread-1',
            userId: 'u1',
            title: 'Why stalled?',
            lastMessageAt: new Date(),
            createdAt: new Date(),
          }),
        ),
        delete: deleteMock,
      },
    } as any;

    const aiService = {
      generateStructuredText: jest
        .fn()
        .mockRejectedValue(new Error('LLM failed')),
      buildUntrustedPrompt: jest.fn().mockReturnValue('prompt'),
    } as any;

    const service = new AiCoachService(prisma, aiService);
    jest
      .spyOn(service, 'sendMessage')
      .mockRejectedValueOnce(
        new Error('AI text generation service encountered an error'),
      );

    await expect(
      service.createThread('u1', { initialMessage: 'Why stalled?' }),
    ).rejects.toThrow('AI text generation service encountered an error');
    expect(deleteMock).toHaveBeenCalledWith({ where: { id: 'thread-1' } });
  });

  it('normalizes DUMBBELL equipment alias and preserves substring catalog match in workoutAssist', async () => {
    const findManyMock = jest.fn().mockResolvedValue([
      {
        name: 'Dumbbell Goblet Squat',
        primaryMuscle: 'QUADS',
        equipment: 'DUMBBELLS',
        movementPattern: 'SQUAT',
      },
    ]);
    const prisma = {
      workoutPlan: { findFirst: jest.fn().mockResolvedValue(null) },
      sleepRecoveryLog: { findFirst: jest.fn().mockResolvedValue(null) },
      exerciseCatalogItem: { findMany: findManyMock },
      personalRecord: { findMany: jest.fn().mockResolvedValue([]) },
    } as any;

    const generateMock = jest.fn().mockResolvedValue({
      data: {
        headline: 'Dumbbell lower swap',
        guidance: 'Use controlled tempo.',
        recommendedSwap: 'Goblet Squat',
        adjustedSets: 3,
        adjustedRepRange: '10-12',
        restSeconds: 90,
        formCues: ['Brace core'],
      },
      durationMs: 120,
      modelName: 'gemini-3.8-flash',
    });

    const service = new AiCoachService(prisma, {
      generateStructuredText: generateMock,
      buildUntrustedPrompt: jest.fn().mockReturnValue('prompt'),
    } as any);

    const res = await service.workoutAssist('u1', {
      mode: 'SWAP_EXERCISE' as any,
      equipmentAvailable: ['dumbbell'],
    });

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          equipment: { in: ['DUMBBELLS'] },
        }),
      }),
    );
    expect(res.recommendedSwap).toBe('Goblet Squat');
    expect(generateMock).toHaveBeenCalledWith(
      'u1',
      'WORKOUT_ASSIST',
      expect.objectContaining({
        jsonSchema: expect.any(Object),
      }),
    );
  });

  it('defaults GeminiProvider to gemini-3.8-flash and treats timeout/503 as retryable fallback errors', async () => {
    const configService = {
      get: jest.fn((key: string) =>
        key === 'GEMINI_API_KEY' ? 'test-fake-key-value' : undefined,
      ),
    } as unknown as ConfigService;

    const provider = new GeminiProvider(configService);
    const generateContent = jest
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error('Request timed out'), { name: 'TimeoutError' }),
      )
      .mockResolvedValueOnce({
        text: JSON.stringify({ reply: 'All good' }),
        usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
      });

    (provider as any).aiClient = { models: { generateContent } };

    const res = await provider.generateStructuredText<{ reply: string }>({
      prompt: 'hi',
      systemInstruction: 'be concise',
      taskType: 'COACH_CHAT',
    });

    expect(res.data.reply).toBe('All good');
    expect(res.modelName).toBe('gemini-3.5-flash-lite');
    expect(generateContent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ model: 'gemini-3.8-flash' }),
    );
  });
});

function viOrJestFn<T>(impl: T) {
  return jest.fn().mockReturnValue(impl);
}
