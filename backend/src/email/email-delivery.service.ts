import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'node:net';
import * as tls from 'node:tls';

export interface OutboundEmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

export interface EmailSendResult {
  delivered: boolean;
  channel: 'RESEND' | 'SMTP' | 'SANDBOX';
  messageId?: string;
}

export interface EmailTransport {
  sendMail(message: OutboundEmailMessage): Promise<EmailSendResult>;
}

const CRLF_OR_NUL_RE = /[\r\n\0]/;
const EMAIL_ADDRESS_RE = /^[^\s@<>()[\],;:\\]+@[^\s@<>()[\],;:\\]+\.[^\s@<>()[\],;:\\]+$/;

export function sanitizeEmailHeaderValue(value: string, fieldName: string): string {
  const raw = String(value ?? '');
  if (CRLF_OR_NUL_RE.test(raw)) {
    throw new BadRequestException({
      code: 'INVALID_EMAIL_HEADER',
      message: `Unsafe control characters rejected in ${fieldName}`,
    });
  }
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

export function sanitizeEmailAddress(raw: string, fieldName = 'email'): string {
  const cleaned = sanitizeEmailHeaderValue(raw, fieldName).toLowerCase();
  if (!cleaned || cleaned.length > 254 || !EMAIL_ADDRESS_RE.test(cleaned)) {
    throw new BadRequestException({
      code: 'INVALID_EMAIL_ADDRESS',
      message: `Invalid ${fieldName} address`,
    });
  }
  return cleaned;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local[0] ?? '*' : `${local[0]}${'*'.repeat(Math.min(5, local.length - 2))}${local[local.length - 1]}`;
  return `${visible}@${domain}`;
}

@Injectable()
export class ConfiguredEmailTransport implements EmailTransport {
  private readonly logger = new Logger(ConfiguredEmailTransport.name);

  constructor(private readonly configService: ConfigService) {}

  async sendMail(message: OutboundEmailMessage): Promise<EmailSendResult> {
    const to = sanitizeEmailAddress(message.to, 'to');
    const subject = sanitizeEmailHeaderValue(message.subject, 'subject').slice(0, 200);
    const fromRaw =
      this.configService.get<string>('MAIL_FROM')?.trim() ||
      this.configService.get<string>('SMTP_FROM')?.trim() ||
      'NutriAI OS <no-reply@nutriai.local>';
    const from = sanitizeEmailHeaderValue(fromRaw, 'from');
    const replyTo = message.replyTo
      ? sanitizeEmailAddress(message.replyTo, 'replyTo')
      : undefined;

    const resendApiKey = this.configService.get<string>('RESEND_API_KEY')?.trim();
    if (resendApiKey) {
      return this.sendViaResend(resendApiKey, { ...message, to, subject }, from, replyTo);
    }

    const smtpHost = this.configService.get<string>('SMTP_HOST')?.trim();
    if (smtpHost) {
      return this.sendViaSmtp(smtpHost, { ...message, to, subject }, from, replyTo);
    }

    const nodeEnv = (this.configService.get<string>('NODE_ENV') || '').toLowerCase();
    if (nodeEnv === 'production') {
      this.logger.error(
        'Refusing verification email dispatch: neither RESEND_API_KEY nor SMTP_HOST is configured in production.',
      );
      throw new ServiceUnavailableException({
        code: 'EMAIL_SERVICE_UNAVAILABLE',
        message: 'Verification email delivery is not configured on this server.',
      });
    }

    return {
      delivered: true,
      channel: 'SANDBOX',
      messageId: `sandbox-${Date.now()}`,
    };
  }

  private async sendViaResend(
    apiKey: string,
    message: OutboundEmailMessage,
    from: string,
    replyTo?: string,
  ): Promise<EmailSendResult> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      this.logger.error(`Resend email delivery failed with HTTP ${res.status}`);
      throw new ServiceUnavailableException({
        code: 'EMAIL_DELIVERY_FAILED',
        message: 'Unable to dispatch verification email. Please retry shortly.',
      });
    }

    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return {
      delivered: true,
      channel: 'RESEND',
      messageId: data.id,
    };
  }

  private async sendViaSmtp(
    host: string,
    message: OutboundEmailMessage,
    from: string,
    replyTo?: string,
  ): Promise<EmailSendResult> {
    const port = Number.parseInt(
      this.configService.get<string>('SMTP_PORT') || '587',
      10,
    );
    const user = this.configService.get<string>('SMTP_USER')?.trim();
    const pass = this.configService.get<string>('SMTP_PASS')?.trim();
    const useImplicitTls = port === 465 || this.configService.get<string>('SMTP_SECURE') === 'true';

    const envelopeFromMatch = from.match(/<([^>]+)>/);
    const envelopeFrom = sanitizeEmailAddress(
      envelopeFromMatch ? envelopeFromMatch[1] : from,
      'envelopeFrom',
    );

    const mimeBoundary = `nutriai-${Date.now().toString(16)}`;
    const bodyLines = [
      `From: ${from}`,
      `To: <${message.to}>`,
      ...(replyTo ? [`Reply-To: <${replyTo}>`] : []),
      `Subject: ${message.subject}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${mimeBoundary}"`,
      '',
      `--${mimeBoundary}`,
      'Content-Type: text/plain; charset=UTF-8',
      '',
      message.text.replace(/^\./gm, '..'),
      '',
      `--${mimeBoundary}`,
      'Content-Type: text/html; charset=UTF-8',
      '',
      message.html.replace(/^\./gm, '..'),
      '',
      `--${mimeBoundary}--`,
      '.',
    ].join('\r\n');

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let socket: net.Socket | tls.TLSSocket;

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        try {
          socket?.destroy();
        } catch {
          // ignore
        }
        reject(err);
      };

      const readResponse = (sock: net.Socket | tls.TLSSocket): Promise<{ code: number; text: string }> =>
        new Promise((res, rej) => {
          let buf = '';
          const onData = (chunk: Buffer) => {
            buf += chunk.toString('utf8');
            const lines = buf.split(/\r?\n/);
            for (let i = 0; i < lines.length - 1; i += 1) {
              const line = lines[i];
              if (/^\d{3} /.test(line)) {
                sock.off('data', onData);
                sock.off('error', onErr);
                res({ code: Number.parseInt(line.slice(0, 3), 10), text: buf });
                return;
              }
            }
          };
          const onErr = (err: Error) => {
            sock.off('data', onData);
            rej(err);
          };
          sock.on('data', onData);
          sock.once('error', onErr);
        });

      const sendCmd = async (
        sock: net.Socket | tls.TLSSocket,
        cmd: string,
        expectedPrefix: number,
      ) => {
        sock.write(`${cmd}\r\n`);
        const resp = await readResponse(sock);
        if (Math.floor(resp.code / 100) !== expectedPrefix) {
          throw new Error(`SMTP error for ${cmd.split(' ')[0]}: ${resp.code}`);
        }
        return resp;
      };

      const runSession = async (initialSock: net.Socket | tls.TLSSocket, alreadyTls: boolean) => {
        socket = initialSock;
        socket.setTimeout(8000, () => fail(new Error('SMTP connection timed out')));

        try {
          const greeting = await readResponse(socket);
          if (Math.floor(greeting.code / 100) !== 2) {
            throw new Error(`SMTP greeting failed: ${greeting.code}`);
          }

          let activeSock: net.Socket | tls.TLSSocket = socket;
          const ehlo = await sendCmd(activeSock, 'EHLO nutriai-os.local', 2);

          if (!alreadyTls && /STARTTLS/i.test(ehlo.text)) {
            await sendCmd(activeSock, 'STARTTLS', 2);
            activeSock = await new Promise<tls.TLSSocket>((res, rej) => {
              const upgraded = tls.connect(
                {
                  socket: activeSock as net.Socket,
                  servername: host,
                  rejectUnauthorized: true,
                },
                () => res(upgraded),
              );
              upgraded.once('error', rej);
            });
            socket = activeSock;
            socket.setTimeout(8000, () => fail(new Error('SMTP TLS timed out')));
            await sendCmd(activeSock, 'EHLO nutriai-os.local', 2);
          }

          if (user && pass) {
            await sendCmd(activeSock, 'AUTH LOGIN', 3);
            await sendCmd(activeSock, Buffer.from(user).toString('base64'), 3);
            await sendCmd(activeSock, Buffer.from(pass).toString('base64'), 2);
          }

          await sendCmd(activeSock, `MAIL FROM:<${envelopeFrom}>`, 2);
          await sendCmd(activeSock, `RCPT TO:<${message.to}>`, 2);
          await sendCmd(activeSock, 'DATA', 3);
          await sendCmd(activeSock, bodyLines, 2);
          activeSock.write('QUIT\r\n');
          activeSock.end();
          settled = true;
          resolve();
        } catch (err) {
          fail(err instanceof Error ? err : new Error('SMTP delivery failed'));
        }
      };

      if (useImplicitTls) {
        const tlsSock = tls.connect({ host, port, servername: host, rejectUnauthorized: true }, () => {
          void runSession(tlsSock, true);
        });
        tlsSock.once('error', fail);
      } else {
        const plainSock = net.connect({ host, port }, () => {
          void runSession(plainSock, false);
        });
        plainSock.once('error', fail);
      }
    }).catch((err) => {
      this.logger.error(`SMTP email delivery error: ${err instanceof Error ? err.message : 'unknown'}`);
      throw new ServiceUnavailableException({
        code: 'EMAIL_DELIVERY_FAILED',
        message: 'Unable to dispatch verification email. Please retry shortly.',
      });
    });

    return {
      delivered: true,
      channel: 'SMTP',
      messageId: `smtp-${Date.now()}`,
    };
  }
}

export interface TestOutboxEntry {
  to: string;
  purpose: string;
  code: string;
  subject: string;
  sentAt: string;
}

@Injectable()
export class EmailDeliveryService {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private readonly testOutbox = new Map<string, TestOutboxEntry[]>();

  constructor(
    private readonly configService: ConfigService,
    @Optional()
    @Inject('EMAIL_TRANSPORT')
    private readonly transport?: EmailTransport,
  ) {}

  private isProduction(): boolean {
    return (this.configService.get<string>('NODE_ENV') || '').toLowerCase() === 'production';
  }

  private isTestEnv(): boolean {
    return (this.configService.get<string>('NODE_ENV') || '').toLowerCase() === 'test';
  }

  getTestOutboxLatest(email: string): TestOutboxEntry | null {
    if (this.isProduction()) {
      return null;
    }
    const normalized = email.trim().toLowerCase();
    const list = this.testOutbox.get(normalized);
    if (!list || list.length === 0) return null;
    return list[list.length - 1];
  }

  clearTestOutbox(): void {
    this.testOutbox.clear();
  }

  async sendVerificationOtp(params: {
    to: string;
    name: string;
    code: string;
    purpose: 'EMAIL_REGISTER' | 'EMAIL_LOGIN' | 'GOOGLE_SIGNUP' | 'GOOGLE_SIGNIN';
    ttlMinutes: number;
  }): Promise<{
    channel: 'RESEND' | 'SMTP' | 'SANDBOX';
    devPreviewCode?: string;
  }> {
    const safeTo = sanitizeEmailAddress(params.to, 'to');
    const safeName = sanitizeEmailHeaderValue(params.name || 'Athlete', 'name').slice(0, 80);

    const actionLabel =
      params.purpose === 'EMAIL_REGISTER'
        ? 'complete your NutriAI OS registration'
        : params.purpose === 'GOOGLE_SIGNUP'
          ? 'finish creating your NutriAI OS account with Google'
          : params.purpose === 'GOOGLE_SIGNIN'
            ? 'verify your Google Sign-In to NutriAI OS'
            : 'sign in to your NutriAI OS account';

    const subject = sanitizeEmailHeaderValue(
      `NutriAI OS verification code`,
      'subject',
    );

    const text = [
      `Hi ${safeName},`,
      '',
      `Use this one-time code to ${actionLabel}:`,
      '',
      `Verification code: ${params.code}`,
      '',
      `This code expires in ${params.ttlMinutes} minutes and can only be used once.`,
      'If you did not initiate this request, you can safely ignore this email.',
    ].join('\n');

    const html = [
      `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #18181b;">`,
      `<h2 style="margin: 0 0 12px; font-size: 20px;">NutriAI OS Verification</h2>`,
      `<p style="margin: 0 0 16px; color: #3f3f46;">Hi ${escapeHtml(safeName)}, use the one-time code below to ${escapeHtml(actionLabel)}:</p>`,
      `<div style="font-size: 30px; font-weight: 700; letter-spacing: 6px; padding: 14px 20px; border-radius: 10px; background: #f4f4f5; display: inline-block; margin-bottom: 16px;">${escapeHtml(params.code)}</div>`,
      `<p style="margin: 0; font-size: 13px; color: #52525b;">Expires in ${params.ttlMinutes} minutes. Never share this code with anyone.</p>`,
      `</div>`,
    ].join('');

    const activeTransport =
      this.transport ?? new ConfiguredEmailTransport(this.configService);

    const result = await activeTransport.sendMail({
      to: safeTo,
      subject,
      text,
      html,
    });

    if (this.isTestEnv()) {
      const existing = this.testOutbox.get(safeTo) ?? [];
      existing.push({
        to: safeTo,
        purpose: params.purpose,
        code: params.code,
        subject,
        sentAt: new Date().toISOString(),
      });
      this.testOutbox.set(safeTo, existing.slice(-10));
    }

    if (result.channel === 'SANDBOX') {
      if (this.isProduction()) {
        throw new ServiceUnavailableException({
          code: 'EMAIL_SERVICE_UNAVAILABLE',
          message: 'Verification email delivery is not configured on this server.',
        });
      }
      this.logger.log(
        `[SANDBOX] Verification OTP prepared for ${maskEmailAddress(safeTo)} (${params.purpose})`,
      );
      return {
        channel: 'SANDBOX',
        devPreviewCode: params.code,
      };
    }

    this.logger.log(
      `Verification email dispatched via ${result.channel} to ${maskEmailAddress(safeTo)} (${params.purpose})`,
    );

    return {
      channel: result.channel,
    };
  }
}
