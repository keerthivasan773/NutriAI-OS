export type SleepAlarmToneType = 'GENTLE_CHIME' | 'SOFT_BELL' | 'VIBRATE_ONLY';

export function getTimezoneClockParts(
  timezone: string,
  now: Date = new Date(),
): { hhmm: string; dateStr: string } {
  let safeTz = 'UTC';
  if (typeof timezone === 'string' && timezone.trim().length > 0) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(now);
      safeTz = timezone;
    } catch {
      safeTz = 'UTC';
    }
  }

  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const hh = timeParts.find((p) => p.type === 'hour')?.value ?? '00';
  const mm = timeParts.find((p) => p.type === 'minute')?.value ?? '00';

  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const yyyy = dateParts.find((p) => p.type === 'year')?.value ?? '2026';
  const mon = dateParts.find((p) => p.type === 'month')?.value ?? '01';
  const dd = dateParts.find((p) => p.type === 'day')?.value ?? '01';

  return {
    hhmm: `${hh}:${mm}`,
    dateStr: `${yyyy}-${mon}-${dd}`,
  };
}

export function computeSleepDurationHours(
  bedtimeHHmm: string,
  wakeTimeHHmm: string,
): number {
  const parseMins = (hhmm: string): number | null => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
    if (!m) return null;
    return Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
  };

  const bed = parseMins(bedtimeHHmm);
  const wake = parseMins(wakeTimeHHmm);
  if (bed === null || wake === null) return 7.5;

  let diff = wake - bed;
  if (diff <= 0) {
    diff += 24 * 60;
  }
  const hours = Math.round((diff / 60) * 10) / 10;
  return Math.max(1, Math.min(16, hours));
}

export function playSleepAlarmTone(tone: SleepAlarmToneType): boolean {
  if (typeof window === 'undefined') return false;

  if (tone === 'VIBRATE_ONLY') {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return navigator.vibrate([250, 120, 250, 120, 250]);
    }
    return false;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;

    if (tone === 'GENTLE_CHIME') {
      // Soft ascending C5-E5-G5-B5 sine chord envelope
      const freqs = [523.25, 659.25, 783.99, 987.77];
      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.0001, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.11, now + i * 0.16 + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.9);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.95);
      });
    } else {
      // SOFT_BELL warm 440Hz/880Hz decaying pulse
      [0, 0.55].forEach((offset) => {
        const baseOsc = ctx.createOscillator();
        const overOsc = ctx.createOscillator();
        const gain = ctx.createGain();
        baseOsc.type = 'sine';
        overOsc.type = 'triangle';
        baseOsc.frequency.setValueAtTime(440, now + offset);
        overOsc.frequency.setValueAtTime(880, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.13, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.75);
        baseOsc.connect(gain);
        overOsc.connect(gain);
        gain.connect(ctx.destination);
        baseOsc.start(now + offset);
        overOsc.start(now + offset);
        baseOsc.stop(now + offset + 0.8);
        overOsc.stop(now + offset + 0.8);
      });
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 2200);
    return true;
  } catch {
    return false;
  }
}
