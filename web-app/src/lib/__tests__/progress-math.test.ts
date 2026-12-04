import { describe, expect, it } from 'vitest';
import {
  formatDayGapLabel,
  formatDistanceFromKm,
  formatLengthFromCm,
  formatSignedWeightDeltaKg,
  formatWeightFromKg,
  getReadinessTone,
  validatePhotoClientPreflight,
} from '@/lib/progress-math';

describe('progress-math helpers', () => {
  it('converts weights, circumferences, and distances cleanly without double-conversion', () => {
    expect(formatWeightFromKg(80, 'kg')).toBe('80.0 kg');
    expect(formatWeightFromKg(80, 'lb')).toBe('176.4 lb');
    expect(formatSignedWeightDeltaKg(-0.5, 'kg')).toBe('-0.50 kg');
    expect(formatLengthFromCm(88.9, 'in')).toBe('35.0 in');
    expect(formatDistanceFromKm(5, 'cm')).toBe('5.00 km');
    expect(formatDistanceFromKm(5, 'in')).toBe('3.11 mi');
  });

  it('validates client photo preflight limits strictly (<= 5 MB, JPEG/PNG/WebP only)', () => {
    expect(
      validatePhotoClientPreflight({ size: 1024, type: 'image/jpeg' }),
    ).toEqual({ ok: true });
    expect(
      validatePhotoClientPreflight({ size: 6 * 1024 * 1024, type: 'image/jpeg' }).ok,
    ).toBe(false);
    expect(
      validatePhotoClientPreflight({ size: 1024, type: 'image/svg+xml' }).ok,
    ).toBe(false);
  });

  it('formats day gaps and maps readiness tones accurately', () => {
    expect(formatDayGapLabel('2026-11-01', '2026-12-01')).toBe('30 days apart');
    expect(getReadinessTone('TRAIN_AS_PLANNED')).toBe('success');
    expect(getReadinessTone('REST_DAY')).toBe('danger');
  });
});
