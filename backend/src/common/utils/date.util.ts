import { BadRequestException } from '@nestjs/common';

const YYYY_MM_DD_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseStrictUtcCalendarDate(dateStr?: string): Date {
  const input = dateStr?.trim();
  if (!input) {
    const todayIso = new Date().toISOString().split('T')[0];
    return parseStrictUtcCalendarDate(todayIso);
  }

  const match = YYYY_MM_DD_REGEX.exec(input);
  if (!match) {
    throw new BadRequestException(
      'Date must be a valid calendar date in YYYY-MM-DD format',
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() + 1 !== month ||
    utc.getUTCDate() !== day
  ) {
    throw new BadRequestException(`Invalid calendar date: ${input}`);
  }

  return utc;
}

export function formatUtcYyyyMmDd(date: Date): string {
  return date.toISOString().split('T')[0];
}
