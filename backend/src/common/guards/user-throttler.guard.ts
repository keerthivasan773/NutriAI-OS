import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Tracks rate limits by authenticated userId when available, falling back to IP.
 * Prevents shared-IP collisions behind the Next.js server-side BFF proxy.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const userId = req?.user?.id;
    if (typeof userId === 'string' && userId.length > 0) {
      return `user:${userId}`;
    }
    return `ip:${req?.ip || req?.connection?.remoteAddress || 'unknown'}`;
  }
}
