import {
  decryptWearableToken,
  encryptWearableToken,
  parseWearableCsvPayload,
  sanitizeCsvTextField,
} from './wearable-crypto-and-csv';

describe('Wearable CSV Parser, Formula Neutralizer & Token Encryption', () => {
  it('encrypts and decrypts sync tokens via AES-256-GCM without leaving plaintext readable', () => {
    const rawToken = 'fitbit-secret-oauth-token-12345';
    const encrypted = encryptWearableToken(rawToken);
    expect(encrypted.startsWith('v1:')).toBe(true);
    expect(encrypted).not.toContain(rawToken);
    expect(encrypted.split(':').length).toBe(4);
    expect(decryptWearableToken(encrypted)).toBe(rawToken);
  });

  it('strips CSV formula-injection prefixes safely including tab and CR', () => {
    expect(sanitizeCsvTextField('=cmd|" /C calc"!A0')).toBe('cmd|" /C calc"!A0');
    expect(sanitizeCsvTextField('+SUM(A1:A2)')).toBe('SUM(A1:A2)');
    expect(sanitizeCsvTextField('-@1+1')).toBe('1+1');
    expect(sanitizeCsvTextField('\t=HYPERLINK("http://evil")')).toBe('HYPERLINK("http://evil")');
  });

  it('parses Google Fit Takeout CSV exports and converts meters to km', () => {
    const takeoutCsv = [
      'Date,Step count,Distance (m),Move Minutes count,Calories (kcal)',
      '2026-12-03,8420,6250,48,310',
    ].join('\n');

    const parsed = parseWearableCsvPayload(takeoutCsv);
    expect(parsed.dailyActivity).toHaveLength(1);
    expect(parsed.dailyActivity[0]).toEqual({
      date: '2026-12-03',
      steps: 8420,
      activeMinutes: 48,
      distanceKm: 6.25,
      estimatedActiveKcal: 310,
      externalHash: 'gfit-csv:2026-12-03:8420',
    });
  });

  it('parses valid multi-stream CSV exports and rejects non-allowlisted headers', () => {
    const validCsv = [
      'type,date,steps,activeMinutes,distanceKm,activityType,startedAt,endedAt,caloriesBurned,weightKg,externalId,note',
      'STEPS,2026-12-03,9500,45,6.8,,,,,,garmin-step-1,',
      'CARDIO,,,,5.1,RUNNING,2026-12-03T06:00:00.000Z,2026-12-03T06:30:00.000Z,340,,garmin-run-1,',
      'WEIGHT,2026-12-03,,,,,,,,73.8,,+Morning Scale',
    ].join('\n');

    const parsed = parseWearableCsvPayload(validCsv);
    expect(parsed.dailyActivity).toHaveLength(1);
    expect(parsed.dailyActivity[0].steps).toBe(9500);
    expect(parsed.cardioSessions).toHaveLength(1);
    expect(parsed.cardioSessions[0].activityType).toBe('RUNNING');
    expect(parsed.weightEntries).toHaveLength(1);
    expect(parsed.weightEntries[0].weight).toBe(73.8);
    expect(parsed.weightEntries[0].note).toBe('Morning Scale');

    expect(() =>
      parseWearableCsvPayload('evilColumn,date\n1,2026-12-03'),
    ).toThrow(/Unsupported CSV column header/);
  });
});
