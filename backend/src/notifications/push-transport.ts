import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  assertPublicPushHostDns,
  createVapidAuthorizationHeader,
  encryptWebPushPayload,
  NotificationPresetPayload,
  validatePushEndpointUrl,
} from './domain/push-security';

export interface PushSendRequest {
  endpoint: string;
  p256dh: string;
  auth: string;
  payload: NotificationPresetPayload;
}

export interface PushSendResult {
  delivered: boolean;
  expired: boolean;
  statusCode: number;
  mode: 'WEB_PUSH' | 'IN_APP_FALLBACK';
  errorMessage?: string;
}

export abstract class PushTransport {
  abstract isConfigured(): boolean;
  abstract getPublicKey(): string | null;
  abstract send(req: PushSendRequest): Promise<PushSendResult>;
}

@Injectable()
export class VapidNodePushTransport implements PushTransport {
  private readonly logger = new Logger(VapidNodePushTransport.name);

  constructor(private readonly configService: ConfigService) {}

  private getCredentials(): {
    publicKey: string;
    privateKey: string;
    subject: string;
  } | null {
    const publicKey = this.configService.get<string>('VAPID_PUBLIC_KEY')?.trim();
    const privateKey = this.configService.get<string>('VAPID_PRIVATE_KEY')?.trim();
    const subject =
      this.configService.get<string>('VAPID_SUBJECT')?.trim() ||
      'mailto:support@nutriai.local';

    if (!publicKey || !privateKey) {
      return null;
    }

    const decodeB64Url = (s: string) =>
      Buffer.from(
        s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='),
        'base64',
      );
    const pubBytes = decodeB64Url(publicKey);
    const privBytes = decodeB64Url(privateKey);
    if (pubBytes.length !== 65 || pubBytes[0] !== 0x04 || privBytes.length !== 32) {
      this.logger.warn('Ignoring malformed VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY length');
      return null;
    }

    return { publicKey, privateKey, subject };
  }

  isConfigured(): boolean {
    return this.getCredentials() !== null;
  }

  getPublicKey(): string | null {
    return this.getCredentials()?.publicKey ?? null;
  }

  async send(req: PushSendRequest): Promise<PushSendResult> {
    const creds = this.getCredentials();
    if (!creds) {
      return {
        delivered: false,
        expired: false,
        statusCode: 0,
        mode: 'IN_APP_FALLBACK',
        errorMessage: 'Web Push VAPID keys are not configured',
      };
    }

    const endpointCheck = validatePushEndpointUrl(req.endpoint);
    if (!endpointCheck.valid || !endpointCheck.url) {
      return {
        delivered: false,
        expired: false,
        statusCode: 400,
        mode: 'WEB_PUSH',
        errorMessage: endpointCheck.reason || 'Blocked push endpoint',
      };
    }

    try {
      await assertPublicPushHostDns(endpointCheck.url);
    } catch (dnsErr) {
      return {
        delivered: false,
        expired: false,
        statusCode: 400,
        mode: 'WEB_PUSH',
        errorMessage: dnsErr instanceof Error ? dnsErr.message : 'Blocked push destination',
      };
    }

    try {
      const body = encryptWebPushPayload({
        payloadJson: JSON.stringify(req.payload),
        p256dh: req.p256dh,
        auth: req.auth,
      });

      const { authorization } = createVapidAuthorizationHeader({
        endpointUrl: endpointCheck.url,
        subject: creds.subject,
        publicKey: creds.publicKey,
        privateKey: creds.privateKey,
      });

      const response = await fetch(endpointCheck.url.toString(), {
        method: 'POST',
        headers: {
          Authorization: authorization,
          'Content-Type': 'application/octet-stream',
          'Content-Encoding': 'aes128gcm',
          TTL: '60',
          Urgency: 'normal',
        },
        body: new Uint8Array(body),
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });

      if (response.status === 404 || response.status === 410) {
        return {
          delivered: false,
          expired: true,
          statusCode: response.status,
          mode: 'WEB_PUSH',
        };
      }

      if (!response.ok) {
        return {
          delivered: false,
          expired: false,
          statusCode: response.status,
          mode: 'WEB_PUSH',
          errorMessage: `Push service responded with HTTP ${response.status}`,
        };
      }

      return {
        delivered: true,
        expired: false,
        statusCode: response.status,
        mode: 'WEB_PUSH',
      };
    } catch (error) {
      this.logger.warn(
        `Web Push delivery error (${endpointCheck.url.host}): ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        delivered: false,
        expired: false,
        statusCode: 502,
        mode: 'WEB_PUSH',
        errorMessage: 'Push delivery timed out or failed',
      };
    }
  }
}
