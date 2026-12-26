import { POWER_ACTION_META } from '../config/laptop';
import type {
  ActiveTimer,
  BridgeResult,
  ConfigBackupSnapshot,
  PowerActionType,
  PowerManagerState,
  RegisteredWindowsTask,
  ScheduleFrequency,
  ShutdownSchedule,
  WakeDiagnosticsReport,
  WakeSchedule,
  WeeklyRule,
} from '../types/power';

/**
 * Menghasilkan representasi perintah CLI Windows 11 Pro (untuk ditampilkan sebagai referensi).
 * Saat berjalan di Electron, eksekusi nyata dilakukan oleh electron/services/* melalui execFile.
 * Catatan: flag /f TIDAK digunakan secara default demi melindungi dokumen belum tersimpan.
 */
export function buildPowerCommandPreview(
  action: PowerActionType,
  options?: { delaySeconds?: number; force?: boolean; comment?: string }
): string {
  const delay = Math.max(0, Math.floor(options?.delaySeconds ?? 0));
  const forceFlag = options?.force ? ' /f' : '';
  const commentFlag = options?.comment ? ` /c "${options.comment}"` : '';

  switch (action) {
    case 'shutdown':
      return `shutdown /s /t ${delay}${forceFlag}${commentFlag}`;
    case 'restart':
      return `shutdown /r /t ${delay}${forceFlag}${commentFlag}`;
    case 'hibernate':
      return 'shutdown /h';
    case 'sleep':
      return 'powershell [SetSuspendState(Suspend, $false, $false)]';
  }
}

export function buildSchtasksCommand(schedule: ShutdownSchedule): string {
  const safeName = schedule.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
  const taskName = `\\SmartPowerManager\\SPM_Shutdown_${safeName}`;
  const actionCmd = buildPowerCommandPreview(schedule.action, {
    delaySeconds: schedule.action === 'shutdown' || schedule.action === 'restart' ? 30 : 0,
    force: schedule.forceClose,
  });

  const freqMap: Record<ScheduleFrequency, string> = {
    daily: '/SC DAILY',
    weekdays: '/SC WEEKLY /D MON,TUE,WED,THU,FRI',
    weekends: '/SC WEEKLY /D SAT,SUN',
    once: schedule.targetDate
      ? `/SC ONCE /SD ${schedule.targetDate.replace(/-/g, '/')}`
      : '/SC ONCE',
  };

  return `schtasks /Create /F ${freqMap[schedule.frequency]} /TN "${taskName}" /TR "${actionCmd}" /ST ${schedule.time}`;
}

export function buildWakePowerCfgCommand(schedule: WakeSchedule): string {
  const safeName = schedule.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  const acFlag = schedule.requireAcPower ? ' -DisallowStartIfOnBatteries' : '';
  return `Register-ScheduledTask -TaskPath "\\SmartPowerManager\\" -TaskName "SPM_Wake_${safeName}" -Settings (New-ScheduledTaskSettingsSet -WakeToRun${acFlag}) -Trigger (New-ScheduledTaskTrigger -Daily -At "${schedule.time}")`;
}

export function createConfigSnapshot(state: PowerManagerState): ConfigBackupSnapshot {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    ...state,
  };
}

/**
 * Layanan jembatan tunggal antara UI React dan Sistem Operasi Windows 11.
 * - Mode Browser Preview: mengembalikan simulasi DEMO yang aman.
 * - Mode Electron Desktop: meneruskan panggilan ke window.powerBridge (IPC tervalidasi).
 */
export const powerBridgeService = {
  isElectronRuntime(): boolean {
    return typeof window !== 'undefined' && Boolean(window.powerBridge?.isElectron);
  },

  async executePowerAction(
    action: PowerActionType,
    options?: { delaySeconds?: number; force?: boolean; comment?: string }
  ): Promise<BridgeResult> {
    const safeOptions = {
      delaySeconds: options?.delaySeconds ?? 0,
      force: options?.force === true, // default false
      comment: options?.comment ?? 'SMART POWER MANAGER',
    };
    const commandPreview = buildPowerCommandPreview(action, safeOptions);
    const timestamp = new Date().toISOString();

    if (typeof window !== 'undefined' && window.powerBridge?.isElectron) {
      return window.powerBridge.executePowerAction(action, safeOptions);
    }

    const actionName = POWER_ACTION_META[action].label;
    return {
      ok: true,
      mode: 'demo',
      message: `Simulasi DEMO: perintah ${actionName} diterima (tidak memengaruhi laptop asli karena berjalan di browser).`,
      commandPreview,
      timestamp,
    };
  },

  async cancelScheduledShutdown(): Promise<BridgeResult> {
    const commandPreview = 'shutdown /a';
    const timestamp = new Date().toISOString();

    if (typeof window !== 'undefined' && window.powerBridge?.isElectron) {
      return window.powerBridge.cancelScheduledShutdown();
    }

    return {
      ok: true,
      mode: 'demo',
      message: 'Simulasi DEMO: jadwal/timer daya yang sedang berjalan berhasil dibatalkan.',
      commandPreview,
      timestamp,
    };
  },

  async syncShutdownSchedule(schedule: ShutdownSchedule): Promise<BridgeResult> {
    const commandPreview = buildSchtasksCommand(schedule);
    const timestamp = new Date().toISOString();

    if (typeof window !== 'undefined' && window.powerBridge?.syncShutdownSchedule) {
      return window.powerBridge.syncShutdownSchedule(schedule);
    }

    return {
      ok: true,
      mode: 'demo',
      message: `Simulasi DEMO: jadwal "${schedule.label}" (${schedule.time}) disimpan di browser.`,
      commandPreview,
      timestamp,
    };
  },

  async removeScheduledTask(
    kind: 'shutdown' | 'wake' | 'timer',
    id?: string
  ): Promise<BridgeResult> {
    const timestamp = new Date().toISOString();
    if (typeof window !== 'undefined' && window.powerBridge?.removeScheduledTask) {
      return window.powerBridge.removeScheduledTask(kind, id);
    }
    return {
      ok: true,
      mode: 'demo',
      message: 'Simulasi DEMO: tugas dihapus dari daftar lokal.',
      commandPreview: `Unregister-ScheduledTask (${kind}:${id ?? 'active'})`,
      timestamp,
    };
  },

  async syncWeeklyRules(rules: WeeklyRule[], forceClose: boolean): Promise<BridgeResult> {
    const timestamp = new Date().toISOString();
    if (typeof window !== 'undefined' && window.powerBridge?.syncWeeklyRules) {
      return window.powerBridge.syncWeeklyRules(rules, forceClose);
    }
    return {
      ok: true,
      mode: 'demo',
      message: 'Simulasi DEMO: jadwal mingguan disimpan lokal (siap disinkronkan di Electron).',
      commandPreview: 'Register-ScheduledTask -TaskPath "\\SmartPowerManager\\" (SPM_Weekly_*)',
      timestamp,
    };
  },

  async listRegisteredTasks(): Promise<BridgeResult<RegisteredWindowsTask[]>> {
    const timestamp = new Date().toISOString();
    if (typeof window !== 'undefined' && window.powerBridge?.listRegisteredTasks) {
      return window.powerBridge.listRegisteredTasks();
    }
    return {
      ok: true,
      mode: 'demo',
      message: 'Daftar tugas Windows hanya dapat dibaca saat berjalan sebagai aplikasi Electron di Windows 11.',
      commandPreview: 'Get-ScheduledTask -TaskPath "\\SmartPowerManager\\"',
      data: [],
      timestamp,
    };
  },

  async registerPersistentTimer(
    timer: ActiveTimer,
    warningMinutesBefore: number,
    forceClose: boolean
  ): Promise<BridgeResult> {
    const timestamp = new Date().toISOString();
    if (typeof window !== 'undefined' && window.powerBridge?.registerPersistentTimer) {
      return window.powerBridge.registerPersistentTimer({
        id: timer.id,
        action: timer.action,
        totalSeconds: timer.totalSeconds,
        startedAt: timer.startedAt,
        targetIso: timer.targetIso,
        label: timer.label,
        warningMinutesBefore,
        forceClose,
      });
    }
    return {
      ok: true,
      mode: 'demo',
      message: `Simulasi DEMO: timer "${timer.label}" aktif di browser. Di Electron, timer didaftarkan ke Windows Task Scheduler agar tetap aktif walau aplikasi ditutup.`,
      commandPreview: buildPowerCommandPreview(timer.action, {
        delaySeconds: timer.totalSeconds,
        force: forceClose,
      }),
      timestamp,
    };
  },

  async cancelPersistentTimer(): Promise<BridgeResult> {
    const timestamp = new Date().toISOString();
    if (typeof window !== 'undefined' && window.powerBridge?.cancelPersistentTimer) {
      return window.powerBridge.cancelPersistentTimer();
    }
    return {
      ok: true,
      mode: 'demo',
      message: 'Simulasi DEMO: timer aktif dibatalkan.',
      commandPreview: 'shutdown /a',
      timestamp,
    };
  },

  async registerWakeTimer(schedule: WakeSchedule): Promise<BridgeResult> {
    const commandPreview = buildWakePowerCfgCommand(schedule);
    const timestamp = new Date().toISOString();

    if (typeof window !== 'undefined' && window.powerBridge?.isElectron) {
      return window.powerBridge.registerWakeTimer(schedule);
    }

    return {
      ok: true,
      mode: 'demo',
      message:
        schedule.mode === 'bios_rtc_info'
          ? 'Informasi: bangun otomatis dari kondisi Shutdown total (S5) tidak didukung oleh Task Scheduler dan bergantung pada fitur RTC Power On BIOS.'
          : `Simulasi DEMO: jadwal bangun "${schedule.label}" dicatat untuk mode Sleep (memerlukan verifikasi Windows Wake Timer saat terhubung ke Electron).`,
      commandPreview,
      timestamp,
    };
  },

  async runWakeDiagnostics(): Promise<BridgeResult<WakeDiagnosticsReport>> {
    const timestamp = new Date().toISOString();
    if (typeof window !== 'undefined' && window.powerBridge?.runWakeDiagnostics) {
      return window.powerBridge.runWakeDiagnostics();
    }

    const demoReport: WakeDiagnosticsReport = {
      timestamp,
      platform: 'browser-demo',
      powerStates: {
        command: 'powercfg /a',
        ok: false,
        stdout: 'Tidak tersedia di mode browser. Jalankan aplikasi Electron di Windows 11 atau jalankan "powercfg /a" di Command Prompt.',
        stderr: '',
      },
      wakeTimers: {
        command: 'powercfg /waketimers',
        ok: false,
        stdout: 'Tidak tersedia di mode browser. Jalankan "powercfg /waketimers" sebagai Administrator di Windows 11.',
        stderr: '',
      },
      wakeArmedDevices: {
        command: 'powercfg /devicequery wake_armed',
        ok: false,
        stdout: 'Tidak tersedia di mode browser.',
        stderr: '',
      },
      lastWake: {
        command: 'powercfg /lastwake',
        ok: false,
        stdout: 'Tidak tersedia di mode browser.',
        stderr: '',
      },
      sleepSupported: false,
      hibernateSupported: false,
      fastStartupWarning: true,
      rtcShutdownWakeSupported: false,
      summary: [
        'Mode DEMO Browser: pemeriksaan perangkat keras belum dijalankan.',
        'Untuk hasil nyata pada Lenovo V14-IIL (BIOS DKCN49WW), jalankan versi desktop Electron di Windows 11 Pro.',
        'Bangun otomatis dari kondisi Shutdown total (S5) TIDAK didukung oleh Task Scheduler tanpa dukungan RTC Power On di BIOS.',
      ],
      biosNote:
        'Lenovo V14-IIL (Machine Type 82C4, BIOS DKCN49WW): Jangan menganggap Task Scheduler dapat menyalakan laptop dari kondisi mati total. Periksa ketersediaan RTC Alarm di BIOS secara manual (aplikasi ini tidak mengubah BIOS otomatis).',
    };

    return {
      ok: true,
      mode: 'demo',
      message:
        'Mode DEMO: tampilkan perintah diagnostik resmi Windows 11 untuk diperiksa pada Lenovo V14-IIL.',
      commandPreview:
        'powercfg /a && powercfg /waketimers && powercfg /devicequery wake_armed && powercfg /lastwake',
      data: demoReport,
      timestamp,
    };
  },

  async checkWakeSupport(): Promise<{
    supported: boolean;
    message: string;
    commandPreview: string;
    report?: WakeDiagnosticsReport | null;
  }> {
    if (typeof window !== 'undefined' && window.powerBridge?.checkWakeSupport) {
      return window.powerBridge.checkWakeSupport();
    }

    const res = await this.runWakeDiagnostics();
    return {
      supported: false,
      message: res.message,
      commandPreview: res.commandPreview,
      report: res.data ?? null,
    };
  },

  async loadPersistentConfig(): Promise<ConfigBackupSnapshot | null> {
    if (typeof window !== 'undefined' && window.powerBridge?.loadConfig) {
      const res = await window.powerBridge.loadConfig();
      return res.ok ? res.data ?? null : null;
    }
    return null;
  },

  async savePersistentConfig(state: PowerManagerState): Promise<BridgeResult<{ filePath: string }> | null> {
    if (typeof window !== 'undefined' && window.powerBridge?.saveConfig) {
      return window.powerBridge.saveConfig(createConfigSnapshot(state));
    }
    return null;
  },

  async exportBackup(state: PowerManagerState): Promise<BridgeResult<{ filePath?: string }>> {
    const snapshot = createConfigSnapshot(state);
    if (typeof window !== 'undefined' && window.powerBridge?.exportBackup) {
      return window.powerBridge.exportBackup(snapshot);
    }

    // Fallback browser: unduh JSON langsung
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const filename = `smart-power-manager-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);

    return {
      ok: true,
      mode: 'demo',
      message: `File backup ${filename} berhasil diunduh.`,
      commandPreview: filename,
      data: { filePath: filename },
      timestamp: new Date().toISOString(),
    };
  },

  async importBackupElectron(): Promise<BridgeResult<ConfigBackupSnapshot | null> | null> {
    if (typeof window !== 'undefined' && window.powerBridge?.importBackup) {
      return window.powerBridge.importBackup();
    }
    return null;
  },

  async getLoginItem(): Promise<boolean> {
    if (typeof window !== 'undefined' && window.powerBridge?.getLoginItemSettings) {
      const res = await window.powerBridge.getLoginItemSettings();
      return Boolean(res.data?.openAtLogin);
    }
    return false;
  },

  async setLoginItem(openAtLogin: boolean): Promise<BridgeResult<{ openAtLogin: boolean }>> {
    if (typeof window !== 'undefined' && window.powerBridge?.setLoginItemSettings) {
      return window.powerBridge.setLoginItemSettings(openAtLogin);
    }
    return {
      ok: true,
      mode: 'demo',
      message:
        'Pengaturan auto-start bersama Windows aktif ketika aplikasi dijalankan sebagai versi desktop Electron.',
      commandPreview: `app.setLoginItemSettings({ openAtLogin: ${openAtLogin} })`,
      data: { openAtLogin },
      timestamp: new Date().toISOString(),
    };
  },

  async notifyDesktop(title: string, body: string): Promise<void> {
    if (typeof window !== 'undefined' && window.powerBridge?.showNotification) {
      await window.powerBridge.showNotification(title, body);
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  },
};

/**
 * Bunyi notifikasi ringan berbasis Web Audio API (tanpa memuat file audio besar).
 */
export function playLightWarningTone(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Abaikan jika browser memblokir autoplay audio
  }
}
