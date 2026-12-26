import { execFile } from 'node:child_process';
import path from 'node:path';

/**
 * Daftar executable Windows yang diizinkan secara ketat.
 * Tidak pernah menggunakan shell: true atau string perintah gabungan dari input pengguna.
 */
const ALLOWED_EXECUTABLES = new Map<string, string>([
  ['shutdown.exe', path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'shutdown.exe')],
  ['schtasks.exe', path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'schtasks.exe')],
  ['powercfg.exe', path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'powercfg.exe')],
  [
    'powershell.exe',
    path.join(
      process.env.SystemRoot || 'C:\\Windows',
      'System32',
      'WindowsPowerShell',
      'v1.0',
      'powershell.exe'
    ),
  ],
]);

export type AllowedExecutableName =
  | 'shutdown.exe'
  | 'schtasks.exe'
  | 'powercfg.exe'
  | 'powershell.exe';

export interface CommandExecutionResult {
  ok: boolean;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  commandPreview: string;
  errorMessage?: string;
}

export function isWindowsPlatform(): boolean {
  return process.platform === 'win32';
}

export function formatSafePreview(executable: AllowedExecutableName, args: string[]): string {
  const safeArgs = args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg));
  return `${executable} ${safeArgs.join(' ')}`;
}

/**
 * Menjalankan perintah Windows menggunakan execFile (shell: false)
 * dengan allowlist executable, timeout, dan batas buffer memori (cocok untuk RAM 4 GB).
 */
export function runAllowedWindowsCommand(
  executable: AllowedExecutableName,
  args: string[],
  timeoutMs = 15_000
): Promise<CommandExecutionResult> {
  const commandPreview = formatSafePreview(executable, args);

  if (!isWindowsPlatform()) {
    return Promise.resolve({
      ok: false,
      exitCode: -1,
      stdout: '',
      stderr: '',
      commandPreview,
      errorMessage: `Perintah Windows (${executable}) hanya dapat dijalankan di sistem operasi Windows (platform saat ini: ${process.platform}).`,
    });
  }

  const resolvedPath = ALLOWED_EXECUTABLES.get(executable);
  if (!resolvedPath) {
    return Promise.resolve({
      ok: false,
      exitCode: -1,
      stdout: '',
      stderr: '',
      commandPreview,
      errorMessage: `Executable "${executable}" tidak termasuk dalam daftar izin keamanan.`,
    });
  }

  return new Promise((resolve) => {
    execFile(
      resolvedPath,
      args,
      {
        shell: false,
        windowsHide: true,
        timeout: timeoutMs,
        maxBuffer: 512 * 1024, // 512 KB agar hemat RAM
        encoding: 'utf8',
      },
      (error, stdout, stderr) => {
        const cleanOut = String(stdout ?? '').trim();
        const cleanErr = String(stderr ?? '').trim();

        if (error) {
          const code =
            typeof (error as NodeJS.ErrnoException).code === 'number'
              ? ((error as unknown as { code: number }).code)
              : null;
          resolve({
            ok: false,
            exitCode: code,
            stdout: cleanOut,
            stderr: cleanErr,
            commandPreview,
            errorMessage: cleanErr || cleanOut || error.message,
          });
          return;
        }

        resolve({
          ok: true,
          exitCode: 0,
          stdout: cleanOut,
          stderr: cleanErr,
          commandPreview,
        });
      }
    );
  });
}

/**
 * Mengodekan skrip PowerShell tetap (tanpa interpolasi input mentah yang tidak tervalidasi)
 * ke UTF-16LE Base64 untuk parameter -EncodedCommand agar bebas injeksi shell.
 */
export function encodePowerShellScript(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64');
}
