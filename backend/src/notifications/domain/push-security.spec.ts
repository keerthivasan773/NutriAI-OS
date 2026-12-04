import { generateKeyPairSync } from 'node:crypto';
import {
  buildSafeNotificationPayload,
  createVapidAuthorizationHeader,
  encryptWebPushPayload,
  evaluateQuietHours,
  isValidIanaTimezone,
  maskEndpointPreview,
  validatePushEndpointUrl,
} from './push-security';

function toBase64Url(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

describe('Push Security & RFC 8291/8292 Helpers', () => {
  it('blocks SSRF targets, private IPv4/IPv6 ranges, embedded creds, and non-HTTPS endpoints', () => {
    expect(validatePushEndpointUrl('http://fcm.googleapis.com/fcm/send/1').valid).toBe(false);
    expect(validatePushEndpointUrl('https://localhost/push').valid).toBe(false);
    expect(validatePushEndpointUrl('https://127.0.0.1/push').valid).toBe(false);
    expect(validatePushEndpointUrl('https://169.254.169.254/latest/meta-data').valid).toBe(false);
    expect(validatePushEndpointUrl('https://10.0.0.12/push').valid).toBe(false);
    expect(validatePushEndpointUrl('https://192.168.1.50/push').valid).toBe(false);
    expect(validatePushEndpointUrl('https://[::1]/push').valid).toBe(false);
    expect(validatePushEndpointUrl('https://[::ffff:127.0.0.1]/push').valid).toBe(false);
    expect(validatePushEndpointUrl('https://[::ffff:169.254.169.254]/push').valid).toBe(false);
    expect(validatePushEndpointUrl('https://user:pass@fcm.googleapis.com/push').valid).toBe(false);

    const allowed = validatePushEndpointUrl('https://fcm.googleapis.com/fcm/send/token-123');
    expect(allowed.valid).toBe(true);
    expect(maskEndpointPreview('https://fcm.googleapis.com/fcm/send/secret-token')).toBe(
      'https://fcm.googleapis.com/***',
    );
  });

  it('evaluates timezone validity and midnight-wrapping quiet hours', () => {
    expect(isValidIanaTimezone('Asia/Kolkata')).toBe(true);
    expect(isValidIanaTimezone('Invalid/Zone')).toBe(false);

    // 23:30 UTC inside 22:30 -> 07:00
    const night = new Date('2026-12-03T23:30:00.000Z');
    const nightCheck = evaluateQuietHours({
      enabled: true,
      startHHmm: '22:30',
      endHHmm: '07:00',
      timezone: 'UTC',
      now: night,
    });
    expect(nightCheck.suppressed).toBe(true);

    // 14:00 UTC outside 22:30 -> 07:00
    const afternoon = new Date('2026-12-03T14:00:00.000Z');
    const afternoonCheck = evaluateQuietHours({
      enabled: true,
      startHHmm: '22:30',
      endHHmm: '07:00',
      timezone: 'UTC',
      now: afternoon,
    });
    expect(afternoonCheck.suppressed).toBe(false);
  });

  it('produces privacy-preserving notification payloads without biometric PII', () => {
    const meal = buildSafeNotificationPayload('MEAL_REMINDER');
    expect(meal.url).toBe('/nutrition');
    expect(meal.body).not.toMatch(/\dkcal|kg|lb|fat/i);
  });

  it('encrypts aes128gcm Web Push payload & signs ES256 VAPID JWT cleanly', () => {
    const clientKeys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const serverKeys = generateKeyPairSync('ec', { namedCurve: 'P-256' });

    const clientJwk = clientKeys.publicKey.export({ format: 'jwk' });
    const pubRaw = Buffer.concat([
      Buffer.from([0x04]),
      Buffer.from(clientJwk.x!, 'base64url'),
      Buffer.from(clientJwk.y!, 'base64url'),
    ]);
    const p256dh = toBase64Url(pubRaw);
    const auth = toBase64Url(Buffer.alloc(16, 7));

    const ciphertext = encryptWebPushPayload({
      payloadJson: JSON.stringify(buildSafeNotificationPayload('TEST')),
      p256dh,
      auth,
    });
    expect(ciphertext.byteLength).toBeGreaterThan(86);

    const serverPubJwk = serverKeys.publicKey.export({ format: 'jwk' });
    const serverPrivJwk = serverKeys.privateKey.export({ format: 'jwk' });
    const serverPubRaw = Buffer.concat([
      Buffer.from([0x04]),
      Buffer.from(serverPubJwk.x!, 'base64url'),
      Buffer.from(serverPubJwk.y!, 'base64url'),
    ]);

    const { authorization } = createVapidAuthorizationHeader({
      endpointUrl: new URL('https://fcm.googleapis.com/fcm/send/abc'),
      subject: 'mailto:test@nutriai.local',
      publicKey: toBase64Url(serverPubRaw),
      privateKey: serverPrivJwk.d!,
    });
    expect(authorization.startsWith('vapid t=')).toBe(true);
    expect(authorization).toContain(', k=');
  });

  it('produces safe sleep bedtime and wake alarm presets and bounds IANA timezone lengths', () => {
    const bedtime = buildSafeNotificationPayload('SLEEP_BEDTIME');
    expect(bedtime.url).toBe('/progress');
    expect(bedtime.tag).toBe('nutriai-sleep-bedtime');

    const wake = buildSafeNotificationPayload('WAKE_UP_ALARM');
    expect(wake.url).toBe('/progress');
    expect(wake.tag).toBe('nutriai-wake-alarm');

    expect(isValidIanaTimezone('America/New_York')).toBe(true);
    expect(isValidIanaTimezone('UTC'.repeat(30))).toBe(false);
    expect(isValidIanaTimezone('America/New_York;drop')).toBe(false);
  });
});
