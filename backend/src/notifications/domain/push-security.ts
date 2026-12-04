import {
  createCipheriv,
  createECDH,
  createHash,
  createHmac,
  createPrivateKey,
  createSign,
  randomBytes,
} from 'node:crypto';
import * as dns from 'node:dns/promises';
import * as net from 'node:net';

export interface NotificationPresetPayload {
  title: string;
  body: string;
  tag: string;
  url: '/' | '/nutrition' | '/workout' | '/progress' | '/coach' | '/settings';
}

export type NotificationPresetType =
  | 'TEST'
  | 'MEAL_REMINDER'
  | 'HYDRATION'
  | 'WORKOUT'
  | 'SLEEP_BEDTIME'
  | 'WAKE_UP_ALARM';

const PRIVATE_HOSTNAME_RE =
  /^(localhost|.*\.localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i;

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function hexPairToIpv4(mapped: string): string | null {
  const m = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (!m) return null;
  const hi = Number.parseInt(m[1], 16);
  const lo = Number.parseInt(m[2], 16);
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice(7);
    if (net.isIPv4(mappedV4)) {
      return isPrivateOrReservedIpv4(mappedV4);
    }
    const dotted = hexPairToIpv4(mappedV4);
    return dotted ? isPrivateOrReservedIpv4(dotted) : true;
  }
  const zeroExpanded = normalized.match(/^(?:0+:){5}ffff:(.+)$/i);
  if (zeroExpanded) {
    const tail = zeroExpanded[1];
    if (net.isIPv4(tail)) return isPrivateOrReservedIpv4(tail);
    const dotted = hexPairToIpv4(tail);
    return dotted ? isPrivateOrReservedIpv4(dotted) : true;
  }
  const firstSegment = normalized.split(':')[0];
  if (!firstSegment) return true;
  const val = Number.parseInt(firstSegment, 16);
  if (Number.isNaN(val)) return true;
  if ((val & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((val & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((val & 0xff00) === 0xff00) return true; // multicast
  return false;
}

export function isBlockedIpAddress(ip: string): boolean {
  const ipType = net.isIP(ip);
  if (ipType === 4) return isPrivateOrReservedIpv4(ip);
  if (ipType === 6) return isPrivateOrReservedIpv6(ip);
  return true;
}

export async function assertPublicPushHostDns(url: URL): Promise<void> {
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (net.isIP(hostname) !== 0) {
    if (isBlockedIpAddress(hostname)) {
      throw new Error('Push endpoint resolved to a private or loopback IP address');
    }
    return;
  }
  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records || records.length === 0) {
    throw new Error('Push endpoint hostname did not resolve to any address');
  }
  for (const rec of records) {
    if (isBlockedIpAddress(rec.address)) {
      throw new Error('Push endpoint hostname resolved to a private or loopback IP address');
    }
  }
}

export function validatePushEndpointUrl(rawEndpoint: string): {
  valid: boolean;
  reason?: string;
  url?: URL;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawEndpoint.trim());
  } catch {
    return { valid: false, reason: 'Malformed push subscription URL' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Push endpoint must use HTTPS' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Push endpoint cannot contain embedded credentials' };
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname || PRIVATE_HOSTNAME_RE.test(hostname)) {
    return { valid: false, reason: 'Push endpoint hostname is not permitted' };
  }

  const ipType = net.isIP(hostname);
  if (ipType === 4 && isPrivateOrReservedIpv4(hostname)) {
    return { valid: false, reason: 'Private or loopback IPv4 push endpoints are blocked' };
  }
  if (ipType === 6 && isPrivateOrReservedIpv6(hostname)) {
    return { valid: false, reason: 'Private or loopback IPv6 push endpoints are blocked' };
  }

  return { valid: true, url: parsed };
}

export function maskEndpointPreview(endpoint: string): string {
  try {
    const parsed = new URL(endpoint);
    return `${parsed.protocol}//${parsed.host}/***`;
  } catch {
    return 'https://***';
  }
}

export function hashEndpoint(endpoint: string): string {
  return createHash('sha256').update(endpoint.trim()).digest('hex');
}

const IANA_TZ_REGEX = /^[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)*$/;

export function isValidIanaTimezone(timezone: string): boolean {
  if (
    typeof timezone !== 'string' ||
    timezone.length < 2 ||
    timezone.length > 64 ||
    !IANA_TZ_REGEX.test(timezone)
  ) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function evaluateQuietHours(params: {
  enabled: boolean;
  startHHmm: string;
  endHHmm: string;
  timezone: string;
  now?: Date;
}): {
  suppressed: boolean;
  localTime: string;
  windowLabel: string;
} {
  const now = params.now ?? new Date();
  const tz = isValidIanaTimezone(params.timezone) ? params.timezone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const hh = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const localTime = `${hh}:${mm}`;
  const windowLabel = `${params.startHHmm}-${params.endHHmm} (${tz})`;

  if (!params.enabled) {
    return { suppressed: false, localTime, windowLabel };
  }

  const toMinutes = (t: string): number => {
    const [hStr, mStr] = t.split(':');
    return Number.parseInt(hStr, 10) * 60 + Number.parseInt(mStr, 10);
  };

  const currentMins = toMinutes(localTime);
  const startMins = toMinutes(params.startHHmm);
  const endMins = toMinutes(params.endHHmm);

  let suppressed = false;
  if (startMins === endMins) {
    suppressed = false;
  } else if (startMins < endMins) {
    suppressed = currentMins >= startMins && currentMins < endMins;
  } else {
    // Overnight wraparound e.g. 22:30 -> 07:00
    suppressed = currentMins >= startMins || currentMins < endMins;
  }

  return { suppressed, localTime, windowLabel };
}

export function buildSafeNotificationPayload(
  type: NotificationPresetType = 'TEST',
): NotificationPresetPayload {
  switch (type) {
    case 'MEAL_REMINDER':
      return {
        title: 'NutriAI OS Check-In',
        body: 'Ready to log your next meal when convenient.',
        tag: 'nutriai-meal',
        url: '/nutrition',
      };
    case 'HYDRATION':
      return {
        title: 'Hydration Reminder',
        body: 'Take a moment for water and check today’s goal.',
        tag: 'nutriai-hydration',
        url: '/nutrition',
      };
    case 'WORKOUT':
      return {
        title: 'Training Reminder',
        body: 'Your session workspace is ready whenever you start.',
        tag: 'nutriai-workout',
        url: '/workout',
      };
    case 'SLEEP_BEDTIME':
      return {
        title: 'Wind-Down Bedtime Reminder',
        body: 'Target bedtime reached — protect your recovery sleep window.',
        tag: 'nutriai-sleep-bedtime',
        url: '/progress',
      };
    case 'WAKE_UP_ALARM':
      return {
        title: 'Wake-Up Recovery Check-In',
        body: 'Good morning — dismiss alarm or log last night’s sleep.',
        tag: 'nutriai-wake-alarm',
        url: '/progress',
      };
    case 'TEST':
    default:
      return {
        title: 'NutriAI OS Reminder',
        body: 'Push alerts are connected on this device.',
        tag: 'nutriai-test',
        url: '/settings',
      };
  }
}

function hmacSha256(key: Buffer, data: Buffer): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

function hkdfExtractAndExpand(
  salt: Buffer,
  ikm: Buffer,
  info: Buffer,
  length: number,
): Buffer {
  const prk = hmacSha256(salt, ikm);
  const okm = hmacSha256(prk, Buffer.concat([info, Buffer.from([0x01])]));
  return okm.subarray(0, length);
}

function base64UrlDecode(input: string): Buffer {
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

function base64UrlEncode(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Pure-Node RFC 8291 (aes128gcm) content encryption for Web Push payloads.
 */
export function encryptWebPushPayload(params: {
  payloadJson: string;
  p256dh: string;
  auth: string;
}): Buffer {
  const clientPublicKey = base64UrlDecode(params.p256dh);
  const authSecret = base64UrlDecode(params.auth);
  if (clientPublicKey.length !== 65 || authSecret.length !== 16) {
    throw new Error('Invalid Web Push subscription key lengths');
  }

  const ecdh = createECDH('prime256v1');
  const serverPublicKey = ecdh.generateKeys();
  const sharedSecret = ecdh.computeSecret(clientPublicKey);
  const salt = randomBytes(16);

  const webPushInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'utf8'),
    clientPublicKey,
    serverPublicKey,
  ]);
  const ikm = hkdfExtractAndExpand(authSecret, sharedSecret, webPushInfo, 32);

  const cek = hkdfExtractAndExpand(
    salt,
    ikm,
    Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'),
    16,
  );
  const nonce = hkdfExtractAndExpand(
    salt,
    ikm,
    Buffer.from('Content-Encoding: nonce\0', 'utf8'),
    12,
  );

  const plaintext = Buffer.concat([
    Buffer.from(params.payloadJson, 'utf8'),
    Buffer.from([0x02]), // delimiter byte
  ]);
  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);

  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096, 0);

  return Buffer.concat([
    salt,
    rs,
    Buffer.from([serverPublicKey.length]),
    serverPublicKey,
    encrypted,
  ]);
}

/**
 * Pure-Node RFC 8292 VAPID ES256 JWT builder (P-256).
 */
export function createVapidAuthorizationHeader(params: {
  endpointUrl: URL;
  subject: string;
  publicKey: string;
  privateKey: string;
}): { authorization: string } {
  const header = base64UrlEncode(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const nowSec = Math.floor(Date.now() / 1000);
  const aud = `${params.endpointUrl.protocol}//${params.endpointUrl.host}`;
  const claims = base64UrlEncode(
    Buffer.from(
      JSON.stringify({
        aud,
        exp: nowSec + 12 * 3600,
        sub: params.subject,
      }),
    ),
  );
  const signingInput = `${header}.${claims}`;

  const pubRaw = base64UrlDecode(params.publicKey);
  const privRaw = base64UrlDecode(params.privateKey);
  const keyObj = createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: base64UrlEncode(pubRaw.subarray(1, 33)),
      y: base64UrlEncode(pubRaw.subarray(33, 65)),
      d: base64UrlEncode(privRaw),
    },
    format: 'jwk',
  });

  const signer = createSign('SHA256');
  signer.update(signingInput);
  const sig = signer.sign({ key: keyObj, dsaEncoding: 'ieee-p1363' });
  const jwt = `${signingInput}.${base64UrlEncode(sig)}`;

  return {
    authorization: `vapid t=${jwt}, k=${params.publicKey}`,
  };
}
