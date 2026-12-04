import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EmailDeliveryService,
  sanitizeEmailAddress,
  sanitizeEmailHeaderValue,
  type EmailTransport,
} from './email-delivery.service';

describe('EmailDeliveryService & CRLF Injection Hardening', () => {
  it('rejects CR, LF, and NUL injection in email headers and addresses', () => {
    expect(() =>
      sanitizeEmailHeaderValue('Code\r\nBcc: attacker@evil.com', 'subject'),
    ).toThrow(BadRequestException);
    expect(() =>
      sanitizeEmailAddress('victim@example.com\nBcc: evil@test.com'),
    ).toThrow(BadRequestException);
    expect(sanitizeEmailAddress('  Athlete@Example.COM  ')).toBe('athlete@example.com');
  });

  it('fails closed with 503 in production when SMTP and RESEND_API_KEY are missing', async () => {
    const prodConfig = {
      get: jest.fn((key: string) => (key === 'NODE_ENV' ? 'production' : undefined)),
    } as unknown as ConfigService;

    const svc = new EmailDeliveryService(prodConfig);
    await expect(
      svc.sendVerificationOtp({
        to: 'athlete@example.com',
        name: 'Athlete',
        code: '123456',
        purpose: 'EMAIL_REGISTER',
        ttlMinutes: 10,
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('dispatches via injected EmailTransport and omits devPreviewCode for live mail channels', async () => {
    const config = {
      get: jest.fn((key: string) => (key === 'NODE_ENV' ? 'test' : undefined)),
    } as unknown as ConfigService;

    const transport: EmailTransport = {
      sendMail: jest.fn().mockResolvedValue({
        delivered: true,
        channel: 'RESEND',
        messageId: 'msg-123',
      }),
    };

    const svc = new EmailDeliveryService(config, transport);
    const result = await svc.sendVerificationOtp({
      to: 'athlete@example.com',
      name: '<script>alert(1)</script>',
      code: '654321',
      purpose: 'GOOGLE_SIGNUP',
      ttlMinutes: 10,
    });

    expect(result).toEqual({ channel: 'RESEND' });
    expect(transport.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'athlete@example.com',
        html: expect.stringContaining('&lt;script&gt;alert(1)&lt;/script&gt;'),
      }),
    );
    expect(svc.getTestOutboxLatest('athlete@example.com')?.code).toBe('654321');
  });
});
