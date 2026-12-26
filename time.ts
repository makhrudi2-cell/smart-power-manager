import type {
  ScheduleFrequency,
  ShutdownSchedule,
  WakeSchedule,
  WeeklyRule,
} from '../types/power';

const ID_DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const ID_TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const ID_SHORT_DATETIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const ID_RELATIVE_DAY_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

export function formatIndonesianDate(date: Date): string {
  return ID_DATE_FORMATTER.format(date);
}

export function formatClockTime(date: Date): string {
  return ID_TIME_FORMATTER.format(date).replace(/\./g, ':');
}

export function formatShortDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return ID_SHORT_DATETIME_FORMATTER.format(date).replace(/\./g, ':');
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatHumanDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const minutes = Math.floor((safe % 3600) / 60);

  if (days > 0) return `${days} hari ${hours} jam`;
  if (hours > 0 && minutes > 0) return `${hours} jam ${minutes} menit`;
  if (hours > 0) return `${hours} jam`;
  if (minutes > 0) return `${minutes} menit`;
  return `${safe} detik`;
}

export function formatOccurrenceLabel(target: Date, now: Date): string {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  const diffDays = Math.round((startOfTarget - startOfToday) / 86_400_000);
  const hh = String(target.getHours()).padStart(2, '0');
  const mm = String(target.getMinutes()).padStart(2, '0');
  const timeStr = `${hh}:${mm}`;

  if (diffDays === 0) return `Hari ini, ${timeStr}`;
  if (diffDays === 1) return `Besok, ${timeStr}`;
  return `${ID_RELATIVE_DAY_FORMATTER.format(target)}, ${timeStr}`;
}

function matchesFrequency(dayIndex: number, frequency: ScheduleFrequency): boolean {
  if (frequency === 'daily') return true;
  if (frequency === 'weekdays') return dayIndex >= 1 && dayIndex <= 5;
  if (frequency === 'weekends') return dayIndex === 0 || dayIndex === 6;
  return true;
}

export function computeNextOccurrenceForSchedule(
  time: string,
  frequency: ScheduleFrequency,
  now: Date,
  targetDate?: string
): Date | null {
  const parts = time.split(':');
  if (parts.length !== 2) return null;
  const hour = Number(parts[0]);
  const minute = Number(parts[1]);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;

  if (frequency === 'once') {
    const base = targetDate ? new Date(`${targetDate}T${time}:00`) : new Date(now);
    if (!targetDate) {
      base.setHours(hour, minute, 0, 0);
      if (base.getTime() <= now.getTime()) {
        base.setDate(base.getDate() + 1);
      }
    }
    return base.getTime() > now.getTime() ? base : null;
  }

  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offset);
    candidate.setHours(hour, minute, 0, 0);
    if (candidate.getTime() <= now.getTime()) continue;
    if (matchesFrequency(candidate.getDay(), frequency)) {
      return candidate;
    }
  }
  return null;
}

export interface NextEventInfo {
  label: string;
  source: string;
  date: Date;
  secondsRemaining: number;
  action?: ShutdownSchedule['action'];
  mode?: WakeSchedule['mode'];
}

export function findNextShutdownEvent(
  schedules: ShutdownSchedule[],
  weeklyRules: WeeklyRule[],
  now: Date
): NextEventInfo | null {
  const candidates: NextEventInfo[] = [];

  for (const s of schedules) {
    if (!s.enabled) continue;
    const next = computeNextOccurrenceForSchedule(s.time, s.frequency, now, s.targetDate);
    if (!next) continue;
    candidates.push({
      label: s.label,
      source: 'Jadwal Mati',
      date: next,
      secondsRemaining: Math.floor((next.getTime() - now.getTime()) / 1000),
      action: s.action,
    });
  }

  for (const rule of weeklyRules) {
    if (!rule.shutdownEnabled) continue;
    const [hour, minute] = rule.shutdownTime.split(':').map(Number);
    if (Number.isNaN(hour) || Number.isNaN(minute)) continue;
    for (let offset = 0; offset <= 7; offset += 1) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offset);
      candidate.setHours(hour, minute, 0, 0);
      if (candidate.getDay() !== rule.jsDayIndex) continue;
      if (candidate.getTime() <= now.getTime()) continue;
      candidates.push({
        label: `Rutinitas ${rule.label}`,
        source: 'Jadwal Mingguan',
        date: candidate,
        secondsRemaining: Math.floor((candidate.getTime() - now.getTime()) / 1000),
        action: rule.shutdownAction,
      });
      break;
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.date.getTime() - b.date.getTime());
  return candidates[0];
}

export function findNextWakeEvent(
  schedules: WakeSchedule[],
  weeklyRules: WeeklyRule[],
  now: Date
): NextEventInfo | null {
  const candidates: NextEventInfo[] = [];

  for (const w of schedules) {
    if (!w.enabled) continue;
    const next = computeNextOccurrenceForSchedule(w.time, w.frequency, now);
    if (!next) continue;
    candidates.push({
      label: w.label,
      source: 'Jadwal Hidup',
      date: next,
      secondsRemaining: Math.floor((next.getTime() - now.getTime()) / 1000),
      mode: w.mode,
    });
  }

  for (const rule of weeklyRules) {
    if (!rule.wakeEnabled) continue;
    const [hour, minute] = rule.wakeTime.split(':').map(Number);
    if (Number.isNaN(hour) || Number.isNaN(minute)) continue;
    for (let offset = 0; offset <= 7; offset += 1) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offset);
      candidate.setHours(hour, minute, 0, 0);
      if (candidate.getDay() !== rule.jsDayIndex) continue;
      if (candidate.getTime() <= now.getTime()) continue;
      candidates.push({
        label: `Bangun ${rule.label}`,
        source: 'Jadwal Mingguan',
        date: candidate,
        secondsRemaining: Math.floor((candidate.getTime() - now.getTime()) / 1000),
        mode: 'sleep_resume',
      });
      break;
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.date.getTime() - b.date.getTime());
  return candidates[0];
}
