import type {
  BackendResponse,
  WakeDiagnosticsReport,
} from '../types/windows';
import { runAllowedWindowsCommand } from './commandRunner';

/**
 * Menjalankan 4 perintah diagnostik resmi Windows powercfg untuk memeriksa
 * kesiapan Wake Timer pada Lenovo V14-IIL (Machine Type 82C4, BIOS DKCN49WW).
 * Tidak mengubah BIOS atau konfigurasi daya sistem secara otomatis.
 */
export async function runWakeDiagnostics(): Promise<
  BackendResponse<WakeDiagnosticsReport>
> {
  const [powerStatesRes, wakeTimersRes, wakeArmedRes, lastWakeRes] =
    await Promise.all([
      runAllowedWindowsCommand('powercfg.exe', ['/a']),
      runAllowedWindowsCommand('powercfg.exe', ['/waketimers']),
      runAllowedWindowsCommand('powercfg.exe', ['/devicequery', 'wake_armed']),
      runAllowedWindowsCommand('powercfg.exe', ['/lastwake']),
    ]);

  const statesText = `${powerStatesRes.stdout}\n${powerStatesRes.stderr}`.toLowerCase();

  const sleepSupported =
    statesText.includes('standby (s3)') ||
    statesText.includes('standby (s0 low power idle)');
  const hibernateSupported =
    statesText.includes('hibernate') &&
    !statesText.includes('hibernate has not been enabled') &&
    !statesText.includes('hibernation has not been enabled');
  const fastStartupWarning = statesText.includes('fast startup');

  const summary: string[] = [];
  if (sleepSupported) {
    summary.push('Mode Sleep terdeteksi tersedia untuk Wake Timer bersyarat.');
  } else {
    summary.push('Mode Sleep tidak terdeteksi aktif — periksa driver chipset & power plan Windows.');
  }
  if (hibernateSupported) {
    summary.push('Mode Hibernate aktif di Windows 11 Pro.');
  } else {
    summary.push('Hibernate belum aktif. Untuk mengaktifkan manual: jalankan powercfg /hibernate on sebagai Admin.');
  }
  if (wakeTimersRes.ok && wakeTimersRes.stdout.toLowerCase().includes('no active wake timers')) {
    summary.push('Belum ada Wake Timer aktif saat pemeriksaan dilakukan.');
  } else if (wakeTimersRes.ok && wakeTimersRes.stdout) {
    summary.push('Terdapat Wake Timer terdaftar pada sistem Windows.');
  }

  const report: WakeDiagnosticsReport = {
    timestamp: new Date().toISOString(),
    platform: process.platform,
    powerStates: {
      command: 'powercfg /a',
      ok: powerStatesRes.ok,
      stdout: powerStatesRes.stdout || powerStatesRes.errorMessage || '',
      stderr: powerStatesRes.stderr,
    },
    wakeTimers: {
      command: 'powercfg /waketimers',
      ok: wakeTimersRes.ok,
      stdout: wakeTimersRes.stdout || wakeTimersRes.errorMessage || '',
      stderr: wakeTimersRes.stderr,
    },
    wakeArmedDevices: {
      command: 'powercfg /devicequery wake_armed',
      ok: wakeArmedRes.ok,
      stdout: wakeArmedRes.stdout || wakeArmedRes.errorMessage || '',
      stderr: wakeArmedRes.stderr,
    },
    lastWake: {
      command: 'powercfg /lastwake',
      ok: lastWakeRes.ok,
      stdout: lastWakeRes.stdout || lastWakeRes.errorMessage || '',
      stderr: lastWakeRes.stderr,
    },
    sleepSupported,
    hibernateSupported,
    fastStartupWarning,
    rtcShutdownWakeSupported: false,
    summary,
    biosNote:
      'Lenovo V14-IIL (Machine Type 82C4, BIOS DKCN49WW): Windows Task Scheduler WakeToRun TIDAK dapat menyalakan laptop dari kondisi Shutdown total (S5). Fitur RTC Power On / Wake by Alarm harus tersedia secara fisik di menu BIOS. Aplikasi ini tidak mengubah BIOS secara otomatis.',
  };

  const anyOk =
    powerStatesRes.ok || wakeTimersRes.ok || wakeArmedRes.ok || lastWakeRes.ok;

  return {
    ok: anyOk,
    mode: 'electron',
    message: anyOk
      ? 'Diagnostik Wake Timer Windows selesai dijalankan.'
      : 'Diagnostik tidak dapat dijalankan pada sistem ini (hanya tersedia di Windows 11).',
    commandPreview:
      'powercfg /a && powercfg /waketimers && powercfg /devicequery wake_armed && powercfg /lastwake',
    data: report,
    timestamp: new Date().toISOString(),
  };
}
