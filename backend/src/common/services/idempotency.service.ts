import {
  Injectable,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as crypto from 'crypto';

@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);

  constructor(private readonly prisma: PrismaService) {}

  async processIdempotentOperation<T = any>(
    userId: string,
    idempotencyKey: string | undefined,
    operation: string,
    payload: any,
    execute: () => Promise<T>,
  ): Promise<T> {
    if (!idempotencyKey || typeof idempotencyKey !== 'string' || !idempotencyKey.trim()) {
      // No idempotency key provided: execute normally without idempotency tracking
      return execute();
    }

    const key = idempotencyKey.trim();
    const requestHash = this.computeHash(payload);

    // Check existing record transactionally for user + key
    const existingRecord = await this.prisma.$transaction(async (tx) =>
      tx.idempotencyKey.findUnique({
        where: { userId_key: { userId, key } },
      }),
    );

    if (existingRecord) {
      if (existingRecord.requestHash === requestHash) {
        this.logger.log(`Idempotency key match for user ${userId}, returning cached response`);
        try {
          return JSON.parse(existingRecord.responseBody) as T;
        } catch {
          return existingRecord.responseBody as any;
        }
      } else {
        this.logger.warn(`Idempotency key conflict for user ${userId}, key reused with different payload`);
        throw new ConflictException({
          statusCode: 409,
          error: {
            code: 'CONFLICT',
            message: 'Idempotency key reused with different request payload',
          },
        });
      }
    }

    // Execute primary operation
    const result = await execute();

    // Persist idempotency result (expires in 24h), checking concurrent P2002 race cleanly
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    try {
      await this.prisma.$transaction(async (tx) => {
        const raced = await tx.idempotencyKey.findUnique({
          where: { userId_key: { userId, key } },
        });
        if (raced) {
          if (raced.requestHash !== requestHash) {
            throw new ConflictException({
              statusCode: 409,
              error: {
                code: 'CONFLICT',
                message: 'Idempotency key reused with different request payload',
              },
            });
          }
          return;
        }
        await tx.idempotencyKey.create({
          data: {
            userId,
            key,
            operation,
            requestHash,
            responseStatus: 200,
            responseBody: JSON.stringify(result),
            expiresAt,
          },
        });
      });
    } catch (err: any) {
      if (err instanceof ConflictException) {
        throw err;
      }
      if (err?.code === 'P2002') {
        const raced = await this.prisma.idempotencyKey.findUnique({
          where: { userId_key: { userId, key } },
        });
        if (raced && raced.requestHash !== requestHash) {
          throw new ConflictException({
            statusCode: 409,
            error: {
              code: 'CONFLICT',
              message: 'Idempotency key reused with different request payload',
            },
          });
        }
      } else {
        this.logger.error(`Failed to record idempotency key for user ${userId}:`, err);
      }
    }

    return result;
  }

  private computeHash(payload: any): string {
    const jsonStr = JSON.stringify(payload || {});
    return crypto.createHash('sha256').update(jsonStr).digest('hex');
  }
}
