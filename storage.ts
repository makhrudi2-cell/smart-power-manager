import { createDefaultState } from '../config/laptop';
import type { PowerManagerState } from '../types/power';

const STORAGE_KEY = 'smart_power_manager_lenovo_v14_state_v1';

/**
 * Penyimpanan lokal ringan berbasis localStorage (mode browser).
 * Di Electron, penyimpanan utama menggunakan file JSON atomik di app.getPath('userData').
 */
export function loadPowerState(): PowerManagerState {
  if (typeof window === 'undefined') {
    return createDefaultState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<PowerManagerState>;
    const defaults = createDefaultState();

    // Hitung ulang sisa detik timer berdasarkan targetIso agar akurat setelah aplikasi ditutup/restart
    let activeTimer = parsed.activeTimer ?? null;
    if (activeTimer && activeTimer.targetIso && !activeTimer.paused) {
      const remaining = Math.floor(
        (new Date(activeTimer.targetIso).getTime() - Date.now()) / 1000
      );
      if (remaining > 0) {
        activeTimer = {
          ...activeTimer,
          remainingSeconds: remaining,
        };
      } else {
        activeTimer = null;
      }
    }

    return {
      shutdownSchedules: Array.isArray(parsed.shutdownSchedules)
        ? parsed.shutdownSchedules
        : defaults.shutdownSchedules,
      wakeSchedules: Array.isArray(parsed.wakeSchedules)
        ? parsed.wakeSchedules
        : defaults.wakeSchedules,
      weeklyRules:
        Array.isArray(parsed.weeklyRules) && parsed.weeklyRules.length === 7
          ? parsed.weeklyRules
          : defaults.weeklyRules,
      activeTimer,
      activityLogs: Array.isArray(parsed.activityLogs)
        ? parsed.activityLogs.slice(0, 150)
        : defaults.activityLogs,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createDefaultState();
  }
}

export function savePowerState(state: PowerManagerState): void {
  if (typeof window === 'undefined') return;
  try {
    const compact: PowerManagerState = {
      ...state,
      activityLogs: state.activityLogs.slice(0, 150),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Abaikan error kuota penyimpanan browser agar antarmuka tetap berjalan lancar
  }
}

export function clearPowerState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Abaikan error
  }
}

export function parseAndValidateBackupJson(jsonText: string): PowerManagerState {
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Isi file backup bukan objek JSON yang valid.');
  }
  const forbidden = ['password', 'windowsPassword', 'credential', 'token'];
  for (const key of forbidden) {
    if (key in parsed) {
      throw new Error(`File backup mengandung kunci sensitif yang ditolak: ${key}`);
    }
  }
  if (!Array.isArray(parsed.shutdownSchedules) || !Array.isArray(parsed.wakeSchedules)) {
    throw new Error('Struktur daftar jadwal pada file backup tidak lengkap.');
  }
  if (!Array.isArray(parsed.weeklyRules) || parsed.weeklyRules.length !== 7) {
    throw new Error('Jadwal mingguan pada file backup harus terdiri dari 7 hari.');
  }

  const defaults = createDefaultState();
  return {
    shutdownSchedules: parsed.shutdownSchedules as PowerManagerState['shutdownSchedules'],
    wakeSchedules: parsed.wakeSchedules as PowerManagerState['wakeSchedules'],
    weeklyRules: parsed.weeklyRules as PowerManagerState['weeklyRules'],
    activeTimer: null, // Jangan langsung menjalankan timer lama demi keamanan
    activityLogs: Array.isArray(parsed.activityLogs)
      ? (parsed.activityLogs as PowerManagerState['activityLogs']).slice(0, 150)
      : defaults.activityLogs,
    settings: {
      ...defaults.settings,
      ...((parsed.settings as Partial<PowerManagerState['settings']>) ?? {}),
    },
  };
}
