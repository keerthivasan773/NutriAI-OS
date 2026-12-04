import { BadRequestException } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { WearableProvider } from '@prisma/client';

export interface WearableProviderCapability {
  provider: WearableProvider;
  label: string;
  nativeBridgeRequired: boolean;
  pwaDisclosure: string;
  supportedStreams: Array<'STEPS' | 'CARDIO' | 'WEIGHT'>;
}

export const WEARABLE_PROVIDER_CAPABILITIES: WearableProviderCapability[] = [
  {
    provider: 'APPLE_HEALTH',
    label: 'Apple Health',
    nativeBridgeRequired: true,
    pwaDisclosure:
      'Browser PWAs cannot access iOS HealthKit IPC directly. Export XML/CSV or use a normalized JSON/CSV bundle.',
    supportedStreams: ['STEPS', 'CARDIO', 'WEIGHT'],
  },
  {
    provider: 'HEALTH_CONNECT',
    label: 'Health Connect (Android)',
    nativeBridgeRequired: true,
    pwaDisclosure:
      'Browser PWAs cannot read Android Health Connect IPC directly. Export and import normalized JSON/CSV records below.',
    supportedStreams: ['STEPS', 'CARDIO', 'WEIGHT'],
  },
  {
    provider: 'GARMIN',
    label: 'Garmin Connect',
    nativeBridgeRequired: false,
    pwaDisclosure:
      'Import Garmin JSON/CSV activity, cardio, and scale exports with automatic hash & overlap deduplication.',
    supportedStreams: ['STEPS', 'CARDIO', 'WEIGHT'],
  },
  {
    provider: 'FITBIT',
    label: 'Fitbit',
    nativeBridgeRequired: false,
    pwaDisclosure:
      'Import Fitbit JSON/CSV step, workout, and weight logs without double-counting cardio.',
    supportedStreams: ['STEPS', 'CARDIO', 'WEIGHT'],
  },
  {
    provider: 'GOOGLE_FIT',
    label: 'Google Fit',
    nativeBridgeRequired: false,
    pwaDisclosure:
      'Connect Google Fit (fitness.activity.read) for 1-tap daily step syncing, or import Google Takeout CSV exports.',
    supportedStreams: ['STEPS'],
  },
  {
    provider: 'STRAVA',
    label: 'Strava',
    nativeBridgeRequired: false,
    pwaDisclosure:
      'Import Strava cardio sessions via normalized CSV/JSON export with temporal overlap protection.',
    supportedStreams: ['CARDIO'],
  },
];

function getWearableEncryptionKey(): Buffer {
  const secret =
    process.env.WEARABLE_TOKEN_SECRET?.trim() ||
    process.env.JWT_ACCESS_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim();

  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'WEARABLE_TOKEN_SECRET or JWT_ACCESS_SECRET must be set in production',
      );
    }
    return createHash('sha256')
      .update('nutriai-dev-wearable-token-key-do-not-use-in-prod')
      .digest();
  }
  return createHash('sha256').update(`wearable-token:${secret}`).digest();
}

export function encryptWearableToken(plaintext: string): string {
  const key = getWearableEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptWearableToken(ciphertext: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Unsupported encrypted wearable token format');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const encrypted = Buffer.from(dataB64, 'base64');
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error('Malformed encrypted wearable token payload');
  }
  const key = getWearableEncryptionKey();
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

export function sanitizeCsvTextField(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.replace(/[\t\r\n]/g, ' ').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  while (/^[=+\-@\t\r]/.test(cleaned)) {
    cleaned = cleaned.slice(1).trim();
  }
  return cleaned ? cleaned.slice(0, 240) : undefined;
}

export interface ParsedWearableStreams {
  dailyActivity: Array<{
    date: string;
    steps: number;
    activeMinutes?: number;
    distanceKm?: number;
    estimatedActiveKcal?: number;
    includesCardioBurn?: boolean;
    externalHash?: string;
  }>;
  cardioSessions: Array<{
    activityType: string;
    intensity?: string;
    startedAt: string;
    endedAt: string;
    distanceKm?: number;
    avgHeartRateBpm?: number;
    caloriesBurnedOverride?: number;
    externalHash?: string;
  }>;
  weightEntries: Array<{
    date: string;
    weight: number;
    weightUnit?: 'KG' | 'LB';
    note?: string;
  }>;
}

const ALLOWED_CSV_HEADERS = new Set([
  'type',
  'date',
  'steps',
  'activeminutes',
  'distancekm',
  'activitytype',
  'intensity',
  'startedat',
  'endedat',
  'avgheartratebpm',
  'caloriesburned',
  'weightkg',
  'externalid',
  'note',
]);

const GOOGLE_TAKEOUT_HEADER_ALIASES: Record<string, string> = {
  'date': 'date',
  'step count': 'steps',
  'steps': 'steps',
  'move minutes count': 'activeminutes',
  'move minutes': 'activeminutes',
  'distance (m)': 'distancem',
  'calories (kcal)': 'caloriesburned',
  'calories burned (kcal)': 'caloriesburned',
  'average heart rate (bpm)': 'avgheartratebpm',
  'weight (kg)': 'weightkg',
};

export function normalizeGoogleTakeoutHeaders(rawHeaders: string[]): {
  headers: string[];
  isTakeoutFormat: boolean;
} {
  const lowered = rawHeaders.map((h) => h.trim().toLowerCase());
  const isTakeoutFormat = lowered.some(
    (h) =>
      h === 'step count' ||
      h === 'move minutes count' ||
      h === 'distance (m)' ||
      h === 'calories (kcal)',
  );

  if (!isTakeoutFormat) {
    return { headers: lowered, isTakeoutFormat: false };
  }

  const mapped = lowered.map((h) => GOOGLE_TAKEOUT_HEADER_ALIASES[h] ?? h);
  return { headers: mapped, isTakeoutFormat: true };
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseWearableCsvPayload(csvPayload: string): ParsedWearableStreams {
  const lines = csvPayload
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new BadRequestException(
      'CSV import must include a header row and at least one data row',
    );
  }
  if (lines.length - 1 > 500) {
    throw new BadRequestException('CSV import cannot exceed 500 records per batch');
  }

  const rawHeaders = splitCsvLine(lines[0]);
  const { headers, isTakeoutFormat } = normalizeGoogleTakeoutHeaders(rawHeaders);
  const allowedTakeoutExtra = new Set(['distancem']);
  const invalidHeader = headers.find(
    (h) =>
      !ALLOWED_CSV_HEADERS.has(h) &&
      !(isTakeoutFormat && allowedTakeoutExtra.has(h)),
  );
  if (invalidHeader !== undefined) {
    throw new BadRequestException(
      `Unsupported CSV column header "${invalidHeader}"`,
    );
  }

  const dailyActivity: ParsedWearableStreams['dailyActivity'] = [];
  const cardioSessions: ParsedWearableStreams['cardioSessions'] = [];
  const weightEntries: ParsedWearableStreams['weightEntries'] = [];

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx += 1) {
    const cells = splitCsvLine(lines[rowIdx]);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = (cells[i] ?? '').trim();
    });

    const rowType = (
      row.type ||
      (isTakeoutFormat && row.date && row.steps !== undefined ? 'STEPS' : '')
    ).toUpperCase();
    if (rowType === 'STEPS' || rowType === 'DAILY_ACTIVITY') {
      const distanceKm = row.distancekm
        ? Number.parseFloat(row.distancekm)
        : row.distancem
          ? Math.round((Number.parseFloat(row.distancem) / 1000) * 100) / 100
          : undefined;
      const stepsVal = Number.parseInt(row.steps || '0', 10);
      const cleanExternalId = sanitizeCsvTextField(row.externalid);
      const externalHash =
        cleanExternalId ||
        (isTakeoutFormat && row.date
          ? `gfit-csv:${row.date}:${stepsVal}`
          : undefined);
      dailyActivity.push({
        date: row.date,
        steps: stepsVal,
        ...(row.activeminutes
          ? { activeMinutes: Number.parseInt(row.activeminutes, 10) }
          : {}),
        ...(distanceKm !== undefined && Number.isFinite(distanceKm)
          ? { distanceKm }
          : {}),
        ...(row.caloriesburned
          ? { estimatedActiveKcal: Number.parseFloat(row.caloriesburned) }
          : {}),
        ...(externalHash ? { externalHash } : {}),
      });
    } else if (rowType === 'CARDIO') {
      cardioSessions.push({
        activityType: (row.activitytype || 'RUNNING').toUpperCase(),
        ...(row.intensity ? { intensity: row.intensity.toUpperCase() } : {}),
        startedAt: row.startedat,
        endedAt: row.endedat,
        ...(row.distancekm
          ? { distanceKm: Number.parseFloat(row.distancekm) }
          : {}),
        ...(row.avgheartratebpm
          ? { avgHeartRateBpm: Number.parseInt(row.avgheartratebpm, 10) }
          : {}),
        ...(row.caloriesburned
          ? { caloriesBurnedOverride: Number.parseFloat(row.caloriesburned) }
          : {}),
        ...(sanitizeCsvTextField(row.externalid)
          ? { externalHash: sanitizeCsvTextField(row.externalid) }
          : {}),
      });
    } else if (rowType === 'WEIGHT') {
      weightEntries.push({
        date: row.date,
        weight: Number.parseFloat(row.weightkg || '0'),
        weightUnit: 'KG',
        note: sanitizeCsvTextField(row.note),
      });
    } else {
      throw new BadRequestException(
        `Row ${rowIdx + 1}: type must be STEPS, CARDIO, or WEIGHT`,
      );
    }
  }

  return { dailyActivity, cardioSessions, weightEntries };
}
