import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface GoogleFitStepBucket {
  date: string;
  steps: number;
}

export interface GoogleFitClient {
  isOAuthConfigured(): boolean;
  refreshAccessToken(refreshToken: string): Promise<{
    accessToken: string;
    expiresIn: number;
    refreshToken?: string;
  }>;
  fetchDailyStepBuckets(params: {
    accessToken: string;
    startTimeMillis: number;
    endTimeMillis: number;
  }): Promise<GoogleFitStepBucket[]>;
}

interface GoogleAggregateResponse {
  bucket?: Array<{
    startTimeMillis?: string;
    endTimeMillis?: string;
    dataset?: Array<{
      point?: Array<{
        value?: Array<{
          intVal?: number;
          fpVal?: number;
        }>;
      }>;
    }>;
  }>;
}

@Injectable()
export class HttpGoogleFitClient implements GoogleFitClient {
  private readonly logger = new Logger(HttpGoogleFitClient.name);

  constructor(private readonly configService: ConfigService) {}

  isOAuthConfigured(): boolean {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID')?.trim();
    const clientSecret = this.configService.get<string>('GOOGLE_CLIENT_SECRET')?.trim();
    return Boolean(clientId && clientSecret);
  }

  async refreshAccessToken(refreshToken: string): Promise<{
    accessToken: string;
    expiresIn: number;
    refreshToken?: string;
  }> {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID')?.trim();
    const clientSecret = this.configService.get<string>('GOOGLE_CLIENT_SECRET')?.trim();
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException({
        code: 'GOOGLE_FIT_NOT_CONFIGURED',
        message: 'Google Fit OAuth credentials are not configured on this server.',
      });
    }

    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      this.logger.warn(`Google Fit token refresh failed with HTTP ${res.status}`);
      throw new ServiceUnavailableException({
        code: 'GOOGLE_FIT_REAUTH_REQUIRED',
        message: 'Google Fit authorization expired. Please reconnect Google Fit.',
      });
    }

    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      refresh_token?: string;
    };
    if (!data.access_token) {
      throw new ServiceUnavailableException({
        code: 'GOOGLE_FIT_REAUTH_REQUIRED',
        message: 'Google Fit token refresh returned no access token.',
      });
    }

    return {
      accessToken: data.access_token,
      expiresIn: typeof data.expires_in === 'number' && data.expires_in > 0 ? data.expires_in : 3600,
      ...(data.refresh_token ? { refreshToken: data.refresh_token } : {}),
    };
  }

  async fetchDailyStepBuckets(params: {
    accessToken: string;
    startTimeMillis: number;
    endTimeMillis: number;
  }): Promise<GoogleFitStepBucket[]> {
    const payload = {
      aggregateBy: [
        {
          dataTypeName: 'com.google.step_count.delta',
          dataSourceId: 'derived:com.google.step_count.delta:com.google.android.gms:estimated_steps',
        },
      ],
      bucketByTime: { durationMillis: 86400000 },
      startTimeMillis: params.startTimeMillis,
      endTimeMillis: params.endTimeMillis,
    };

    const doRequest = async () =>
      fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });

    let res = await doRequest();
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      await new Promise((r) => setTimeout(r, 200));
      res = await doRequest();
    }

    if (res.status === 401) {
      const err = new Error('GOOGLE_FIT_UNAUTHORIZED');
      (err as any).statusCode = 401;
      throw err;
    }

    if (!res.ok) {
      this.logger.warn(`Google Fit aggregate failed with HTTP ${res.status}`);
      throw new ServiceUnavailableException({
        code: 'GOOGLE_FIT_UPSTREAM_ERROR',
        message: `Google Fit API returned status ${res.status}. Try again shortly.`,
      });
    }

    const json = (await res.json()) as GoogleAggregateResponse;
    const buckets = Array.isArray(json.bucket) ? json.bucket : [];
    const results: GoogleFitStepBucket[] = [];

    for (const bucket of buckets) {
      const startMs = Number.parseInt(bucket.startTimeMillis || '0', 10);
      if (!Number.isFinite(startMs) || startMs <= 0) continue;
      const dateStr = new Date(startMs).toISOString().split('T')[0];

      let stepsSum = 0;
      for (const dataset of bucket.dataset ?? []) {
        for (const point of dataset.point ?? []) {
          for (const val of point.value ?? []) {
            if (typeof val.intVal === 'number' && Number.isFinite(val.intVal)) {
              stepsSum += Math.max(0, Math.round(val.intVal));
            } else if (typeof val.fpVal === 'number' && Number.isFinite(val.fpVal)) {
              stepsSum += Math.max(0, Math.round(val.fpVal));
            }
          }
        }
      }

      results.push({
        date: dateStr,
        steps: Math.min(150000, stepsSum),
      });
    }

    return results;
  }
}
