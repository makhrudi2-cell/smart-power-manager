import type { BackendResponse, PowerActionType } from '../types/windows';
import {
  encodePowerShellScript,
  runAllowedWindowsCommand,
} from './commandRunner';
import { isValidPowerAction, validatePowerOptions } from './validation';

function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Menjalankan aksi daya Windows 11 secara nyata.
 * Catatan keamanan: flag /f TIDAK digunakan secara default agar dokumen
 * pengguna yang belum tersimpan tidak hilang secara paksa.
 */
export async function executeWindowsPowerAction(
  actionInput: unknown,
  optionsInput?: unknown
): Promise<BackendResponse> {
  if (!isValidPowerAction(actionInput)) {
    return {
      ok: false,
      mode: 'electron',
      message: 'Aksi daya tidak valid atau tidak diizinkan.',
      commandPreview: '-',
      timestamp: nowIso(),
    };
  }

  let opts;
  try {
    opts = validatePowerOptions(optionsInput);
  } catch (err) {
    return {
      ok: false,
      mode: 'electron',
      message: err instanceof Error ? err.message : 'Parameter perintah tidak valid.',
      commandPreview: '-',
      timestamp: nowIso(),
    };
  }

  const action: PowerActionType = actionInput;

  if (action === 'shutdown' || action === 'restart') {
    const modeFlag = action === 'shutdown' ? '/s' : '/r';
    const args = [modeFlag, '/t', String(opts.delaySeconds)];
    if (opts.force) {
      args.push('/f');
    }
    if (opts.comment) {
      args.push('/c', opts.comment);
    }

    const res = await runAllowedWindowsCommand('shutdown.exe', args);
    return {
      ok: res.ok,
      mode: 'electron',
      message: res.ok
        ? `${action === 'shutdown' ? 'Shutdown' : 'Restart'} Windows dijadwalkan dalam ${opts.delaySeconds} detik.`
        : `Gagal menjalankan ${action}: ${res.errorMessage}`,
      commandPreview: res.commandPreview,
      exitCode: res.exitCode,
      stdout: res.stdout,
      stderr: res.stderr,
      timestamp: nowIso(),
    };
  }

  if (action === 'hibernate') {
    // shutdown.exe /h tidak menerima /t atau /f
    const res = await runAllowedWindowsCommand('shutdown.exe', ['/h']);
    return {
      ok: res.ok,
      mode: 'electron',
      message: res.ok
        ? 'Perintah Hibernate dikirim ke Windows 11.'
        : `Hibernate gagal (pastikan Hibernate aktif via powercfg /hibernate on): ${res.errorMessage}`,
      commandPreview: res.commandPreview,
      exitCode: res.exitCode,
      stdout: res.stdout,
      stderr: res.stderr,
      timestamp: nowIso(),
    };
  }

  // Sleep menggunakan .NET SetSuspendState via PowerShell agar tidak memicu Hibernate salah
  const sleepScript = `
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false) | Out-Null
`.trim();
  const res = await runAllowedWindowsCommand('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-WindowStyle',
    'Hidden',
    '-EncodedCommand',
    encodePowerShellScript(sleepScript),
  ]);

  return {
    ok: res.ok,
    mode: 'electron',
    message: res.ok
      ? 'Perintah Sleep (Suspend) dikirim ke Windows 11.'
      : `Sleep gagal dijalankan: ${res.errorMessage}`,
    commandPreview: 'powershell.exe [SetSuspendState(Suspend, $false, $false)]',
    exitCode: res.exitCode,
    stdout: res.stdout,
    stderr: res.stderr,
    timestamp: nowIso(),
  };
}

export async function cancelWindowsShutdown(): Promise<BackendResponse> {
  const res = await runAllowedWindowsCommand('shutdown.exe', ['/a']);
  // Kode 1116 berarti memang tidak ada shutdown tertunda di Windows
  const noPending = !res.ok && (res.stderr.includes('1116') || res.stdout.includes('1116'));

  return {
    ok: res.ok || noPending,
    mode: 'electron',
    message: res.ok
      ? 'Shutdown atau restart Windows yang sedang tertunda berhasil dibatalkan.'
      : noPending
        ? 'Tidak ada shutdown tertunda aktif di Windows saat ini.'
        : `Gagal membatalkan shutdown: ${res.errorMessage}`,
    commandPreview: res.commandPreview,
    exitCode: res.exitCode,
    stdout: res.stdout,
    stderr: res.stderr,
    timestamp: nowIso(),
  };
}
