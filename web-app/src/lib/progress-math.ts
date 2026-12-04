export type WeightDisplayUnit = 'kg' | 'lb';
export type LengthDisplayUnit = 'cm' | 'in';

const LB_PER_KG = 2.2046226218;
const CM_PER_INCH = 2.54;
const KM_PER_MILE = 1.609344;

export const MAX_CLIENT_PHOTO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_CLIENT_PHOTO_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function formatWeightFromKg(kg: number, unit: WeightDisplayUnit): string {
  const val = unit === 'lb' ? round1(kg * LB_PER_KG) : round1(kg);
  return `${val.toFixed(1)} ${unit}`;
}

export function formatSignedWeightDeltaKg(
  deltaKg: number,
  unit: WeightDisplayUnit,
): string {
  const val = unit === 'lb' ? round2(deltaKg * LB_PER_KG) : round2(deltaKg);
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)} ${unit}`;
}

export function formatLengthFromCm(cm: number, unit: LengthDisplayUnit): string {
  const val = unit === 'in' ? round1(cm / CM_PER_INCH) : round1(cm);
  return `${val.toFixed(1)} ${unit}`;
}

export function formatSignedLengthDeltaCm(
  deltaCm: number,
  unit: LengthDisplayUnit,
): string {
  const val = unit === 'in' ? round1(deltaCm / CM_PER_INCH) : round1(deltaCm);
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)} ${unit}`;
}

export function formatDistanceFromKm(
  km: number,
  lengthUnit: LengthDisplayUnit,
): string {
  if (lengthUnit === 'in') {
    return `${round2(km / KM_PER_MILE).toFixed(2)} mi`;
  }
  return `${round2(km).toFixed(2)} km`;
}

export function validatePhotoClientPreflight(file: {
  size: number;
  type: string;
}): { ok: true } | { ok: false; message: string } {
  if (file.size <= 0) {
    return { ok: false, message: 'Selected image file is empty.' };
  }
  if (file.size > MAX_CLIENT_PHOTO_BYTES) {
    return {
      ok: false,
      message: 'Image must be 5 MB or smaller before upload.',
    };
  }
  if (!ALLOWED_CLIENT_PHOTO_MIME.has(file.type.toLowerCase())) {
    return {
      ok: false,
      message: 'Only JPEG, PNG, and WebP photos are supported.',
    };
  }
  return { ok: true };
}

export function getReadinessTone(
  recommendation: string,
): 'success' | 'info' | 'warning' | 'danger' | 'neutral' {
  switch (recommendation) {
    case 'TRAIN_AS_PLANNED':
      return 'success';
    case 'TRAIN_LIGHT':
      return 'info';
    case 'ACTIVE_RECOVERY':
      return 'warning';
    case 'REST_DAY':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function formatDayGapLabel(dateA: string, dateB: string): string {
  const msA = Date.parse(`${dateA}T00:00:00Z`);
  const msB = Date.parse(`${dateB}T00:00:00Z`);
  if (!Number.isFinite(msA) || !Number.isFinite(msB)) return '0 days';
  const days = Math.abs(Math.round((msB - msA) / (24 * 60 * 60 * 1000)));
  return `${days} day${days === 1 ? '' : 's'} apart`;
}
