import type {
  AppConfigSnapshot,
  PowerActionType,
  ScheduleFrequency,
  ShutdownScheduleInput,
  ValidatedPowerOptions,
  WakeMode,
  WakeScheduleInput,
} from '../types/windows';

const VALID_ACTIONS = new Set<PowerActionType>(['shutdown', 'restart', 'sleep', 'hibernate']);
const VALID_FREQUENCIES = new Set<ScheduleFrequency>(['daily', 'once', 'weekdays', 'weekends']);
const VALID_WAKE_MODES = new Set<WakeMode>(['sleep_resume', 'hibernate_resume', 'bios_rtc_info']);

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{2,64}$/;

export function isValidPowerAction(value: unknown): value is PowerActionType {
  return typeof value === 'string' && VALID_ACTIONS.has(value as PowerActionType);
}

export function isValidFrequency(value: unknown): value is ScheduleFrequency {
  return typeof value === 'string' && VALID_FREQUENCIES.has(value as ScheduleFrequency);
}

export function isValidWakeMode(value: unknown): value is WakeMode {
  return typeof value === 'string' && VALID_WAKE_MODES.has(value as WakeMode);
}

export function sanitizeTaskId(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new Error('ID jadwal tidak valid.');
  }
  const cleaned = raw.trim();
  if (!SAFE_ID_RE.test(cleaned)) {
    throw new Error('ID jadwal hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.');
  }
  return cleaned;
}

export function sanitizeTextLabel(raw: unknown, maxLength = 60, fallback = 'Jadwal'): string {
  if (typeof raw !== 'string') return fallback;
  // Buang karakter kontrol dan karakter shell berbahaya
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F"'`;|&$<>\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

export function validateTimeHHMM(raw: unknown): string {
  if (typeof raw !== 'string' || !TIME_RE.test(raw.trim())) {
    throw new Error('Format waktu harus HH:mm (00:00 sampai 23:59).');
  }
  return raw.trim();
}

export function validateDateYYYYMMDD(raw: unknown): string {
  if (typeof raw !== 'string' || !DATE_RE.test(raw.trim())) {
    throw new Error('Format tanggal harus YYYY-MM-DD.');
  }
  const cleaned = raw.trim();
  const [y, m, d] = cleaned.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    throw new Error('Tanggal tidak valid pada kalender.');
  }
  return cleaned;
}

/**
 * Mengonversi YYYY-MM-DD ke format MM/DD/YYYY atau lokal schtasks.
 * Menggunakan format YYYY/MM/DD tidak selalu cocok di semua locale Windows,
 * jadi kita mengonversi di PowerShell ScheduledTaskTrigger bila butuh independen locale.
 */
export function validatePowerOptions(raw: unknown): ValidatedPowerOptions {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const delayRaw = typeof input.delaySeconds === 'number' ? input.delaySeconds : 0;
  if (!Number.isFinite(delayRaw) || delayRaw < 0 || delayRaw > 86_400) {
    throw new Error('Penundaan waktu harus antara 0 sampai 86400 detik (24 jam).');
  }

  // Keamanan: force (/f) WAJIB default false agar dokumen belum tersimpan tidak hilang.
  const force = input.force === true;
  const comment = sanitizeTextLabel(input.comment, 100, 'SMART POWER MANAGER');

  return {
    delaySeconds: Math.floor(delayRaw),
    force,
    comment,
  };
}

export function validateShutdownSchedule(raw: unknown): ShutdownScheduleInput {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Data jadwal mati tidak valid.');
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidPowerAction(obj.action)) {
    throw new Error('Jenis aksi daya tidak diizinkan.');
  }
  if (!isValidFrequency(obj.frequency)) {
    throw new Error('Frekuensi jadwal tidak valid.');
  }

  const notifyRaw = typeof obj.notifyBeforeMin === 'number' ? obj.notifyBeforeMin : 5;
  const notifyBeforeMin = Math.max(0, Math.min(60, Math.floor(notifyRaw)));

  return {
    id: sanitizeTaskId(obj.id),
    label: sanitizeTextLabel(obj.label, 60, 'Jadwal Mati'),
    time: validateTimeHHMM(obj.time),
    action: obj.action,
    frequency: obj.frequency,
    targetDate:
      obj.frequency === 'once' && obj.targetDate
        ? validateDateYYYYMMDD(obj.targetDate)
        : undefined,
    enabled: obj.enabled === true,
    notifyBeforeMin,
    // Default false demi mencegah kehilangan dokumen
    forceClose: obj.forceClose === true,
  };
}

export function validateWakeSchedule(raw: unknown): WakeScheduleInput {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Data jadwal bangun tidak valid.');
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidFrequency(obj.frequency)) {
    throw new Error('Frekuensi jadwal bangun tidak valid.');
  }
  if (!isValidWakeMode(obj.mode)) {
    throw new Error('Mode bangun tidak valid.');
  }

  return {
    id: sanitizeTaskId(obj.id),
    label: sanitizeTextLabel(obj.label, 60, 'Jadwal Bangun'),
    time: validateTimeHHMM(obj.time),
    frequency: obj.frequency,
    mode: obj.mode,
    enabled: obj.enabled === true,
    requireAcPower: obj.requireAcPower !== false,
    note: sanitizeTextLabel(obj.note, 160, ''),
  };
}

export function validateBackupSnapshot(raw: unknown): AppConfigSnapshot {
  if (!raw || typeof raw !== 'object') {
    throw new Error('File backup tidak berupa objek JSON yang valid.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.shutdownSchedules) || !Array.isArray(obj.wakeSchedules)) {
    throw new Error('Struktur backup tidak memiliki daftar jadwal yang lengkap.');
  }
  if (!Array.isArray(obj.weeklyRules) || obj.weeklyRules.length !== 7) {
    throw new Error('Jadwal mingguan dalam backup harus berisi tepat 7 hari.');
  }

  // Tolak field mencurigakan / password
  const forbiddenKeys = ['password', 'windowsPassword', 'credential', 'token'];
  for (const key of forbiddenKeys) {
    if (key in obj) {
      throw new Error(`File backup mengandung kunci sensitif yang tidak diizinkan: ${key}`);
    }
  }

  const shutdownSchedules = obj.shutdownSchedules.slice(0, 50).map(validateShutdownSchedule);
  const wakeSchedules = obj.wakeSchedules.slice(0, 50).map(validateWakeSchedule);

  const settingsRaw = (obj.settings && typeof obj.settings === 'object'
    ? obj.settings
    : {}) as Record<string, unknown>;

  const defaultQuickAction = isValidPowerAction(settingsRaw.defaultQuickAction)
    ? settingsRaw.defaultQuickAction
    : 'shutdown';

  const warningMinutesBefore = Math.max(
    1,
    Math.min(30, Math.floor(Number(settingsRaw.warningMinutesBefore) || 3))
  );

  const batterySafeShutdownPercent = Math.max(
    5,
    Math.min(50, Math.floor(Number(settingsRaw.batterySafeShutdownPercent) || 15))
  );

  const weeklyRules = obj.weeklyRules.map((item) => {
    const r = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      day: sanitizeTextLabel(r.day, 16, 'senin').toLowerCase(),
      label: sanitizeTextLabel(r.label, 20, 'Hari'),
      shortLabel: sanitizeTextLabel(r.shortLabel, 6, 'H'),
      jsDayIndex: Math.max(0, Math.min(6, Math.floor(Number(r.jsDayIndex) || 0))),
      wakeEnabled: r.wakeEnabled === true,
      wakeTime: validateTimeHHMM(r.wakeTime),
      shutdownEnabled: r.shutdownEnabled === true,
      shutdownTime: validateTimeHHMM(r.shutdownTime),
      shutdownAction: isValidPowerAction(r.shutdownAction) ? r.shutdownAction : 'shutdown',
    };
  });

  const activityLogs = Array.isArray(obj.activityLogs)
    ? obj.activityLogs.slice(0, 150).map((entry) => {
        const l = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
        return {
          id: sanitizeTextLabel(l.id, 64, 'log-restored'),
          timestamp:
            typeof l.timestamp === 'string' ? l.timestamp : new Date().toISOString(),
          category: sanitizeTextLabel(l.category, 24, 'sistem'),
          title: sanitizeTextLabel(l.title, 120, 'Aktivitas'),
          detail: sanitizeTextLabel(l.detail, 260, ''),
          status: sanitizeTextLabel(l.status, 24, 'info'),
          commandPreview:
            typeof l.commandPreview === 'string'
              ? l.commandPreview.slice(0, 260)
              : undefined,
        };
      })
    : [];

  return {
    version: 1,
    savedAt: new Date().toISOString(),
    shutdownSchedules,
    wakeSchedules,
    weeklyRules,
    activeTimer: null, // Jangan langsung memicu timer lama saat restore demi keamanan
    activityLogs,
    settings: {
      warningMinutesBefore,
      soundAlertEnabled: settingsRaw.soundAlertEnabled !== false,
      browserNotificationEnabled: settingsRaw.browserNotificationEnabled === true,
      defaultQuickAction,
      forceCloseApps: settingsRaw.forceCloseApps === true,
      requireAcForWake: settingsRaw.requireAcForWake !== false,
      confirmBeforeAction: settingsRaw.confirmBeforeAction !== false,
      autoStartSimulationNotice: settingsRaw.autoStartSimulationNotice !== false,
      batterySafeShutdownPercent,
      launchAtLogin: settingsRaw.launchAtLogin === true,
      minimizeToTray: settingsRaw.minimizeToTray !== false,
    },
  };
}
