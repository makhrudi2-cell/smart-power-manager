import { app, dialog } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AppConfigSnapshot, BackendResponse } from '../types/windows';
import { validateBackupSnapshot } from './validation';

const CONFIG_FILENAME = 'smart-power-manager-config.json';
const BACKUP_FILENAME = 'smart-power-manager-config.bak.json';

function getConfigDir(): string {
  return app.getPath('userData');
}

function getConfigPath(): string {
  return path.resolve(getConfigDir(), CONFIG_FILENAME);
}

function getBackupPath(): string {
  return path.resolve(getConfigDir(), BACKUP_FILENAME);
}

/**
 * Menyimpan konfigurasi secara atomik (tulis ke file sementara lalu rename)
 * agar jadwal tidak rusak atau hilang jika laptop mendadak mati.
 * Tidak pernah menyimpan password Windows.
 */
export async function saveConfigAtomic(
  raw: unknown
): Promise<BackendResponse<{ filePath: string }>> {
  try {
    const validated = validateBackupSnapshot(raw);
    const dir = getConfigDir();
    await fs.mkdir(dir, { recursive: true });

    const targetPath = getConfigPath();
    const backupPath = getBackupPath();
    const tempPath = path.resolve(dir, `${CONFIG_FILENAME}.tmp`);

    // Pastikan seluruh path tetap berada di dalam userData
    if (!targetPath.startsWith(dir + path.sep) || !tempPath.startsWith(dir + path.sep)) {
      throw new Error('Lokasi penyimpanan di luar direktori userData tidak diizinkan.');
    }

    const serialized = JSON.stringify(validated, null, 2);

    try {
      await fs.copyFile(targetPath, backupPath);
    } catch {
      // Abaikan jika file lama belum ada
    }

    await fs.writeFile(tempPath, serialized, 'utf8');
    await fs.rename(tempPath, targetPath);

    return {
      ok: true,
      mode: 'electron',
      message: 'Konfigurasi berhasil disimpan secara aman di perangkat lokal.',
      commandPreview: `userData/${CONFIG_FILENAME}`,
      data: { filePath: targetPath },
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'electron',
      message: `Gagal menyimpan konfigurasi: ${err instanceof Error ? err.message : 'Error tidak diketahui'}`,
      commandPreview: `userData/${CONFIG_FILENAME}`,
      timestamp: new Date().toISOString(),
    };
  }
}

export async function loadConfigSafe(): Promise<
  BackendResponse<AppConfigSnapshot | null>
> {
  const targetPath = getConfigPath();
  const backupPath = getBackupPath();

  for (const candidate of [targetPath, backupPath]) {
    try {
      const content = await fs.readFile(candidate, 'utf8');
      const parsed = JSON.parse(content);
      const validated = validateBackupSnapshot(parsed);
      return {
        ok: true,
        mode: 'electron',
        message: 'Konfigurasi lokal berhasil dimuat.',
        commandPreview: candidate,
        data: validated,
        timestamp: new Date().toISOString(),
      };
    } catch {
      // Coba cadangan berikutnya jika file utama rusak/belum ada
    }
  }

  return {
    ok: true,
    mode: 'electron',
    message: 'Belum ada konfigurasi tersimpan. Menggunakan nilai awal.',
    commandPreview: targetPath,
    data: null,
    timestamp: new Date().toISOString(),
  };
}

export async function exportConfigBackupDialog(
  raw: unknown
): Promise<BackendResponse<{ filePath?: string }>> {
  try {
    const validated = validateBackupSnapshot(raw);
    const defaultName = `smart-power-manager-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const result = await dialog.showSaveDialog({
      title: 'Simpan Backup Konfigurasi SMART POWER MANAGER',
      defaultPath: path.join(app.getPath('documents'), defaultName),
      filters: [{ name: 'Backup JSON', extensions: ['json'] }],
    });

    if (result.canceled || !result.filePath) {
      return {
        ok: false,
        mode: 'electron',
        message: 'Ekspor backup dibatalkan oleh pengguna.',
        commandPreview: 'dialog.showSaveDialog',
        timestamp: new Date().toISOString(),
      };
    }

    await fs.writeFile(result.filePath, JSON.stringify(validated, null, 2), 'utf8');
    return {
      ok: true,
      mode: 'electron',
      message: `Backup berhasil disimpan ke ${path.basename(result.filePath)}.`,
      commandPreview: result.filePath,
      data: { filePath: result.filePath },
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'electron',
      message: `Gagal mengekspor backup: ${err instanceof Error ? err.message : 'Error'}`,
      commandPreview: 'dialog.showSaveDialog',
      timestamp: new Date().toISOString(),
    };
  }
}

export async function importConfigBackupDialog(): Promise<
  BackendResponse<AppConfigSnapshot | null>
> {
  try {
    const result = await dialog.showOpenDialog({
      title: 'Pilih File Backup SMART POWER MANAGER',
      properties: ['openFile'],
      filters: [{ name: 'Backup JSON', extensions: ['json'] }],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return {
        ok: false,
        mode: 'electron',
        message: 'Pemulihan backup dibatalkan oleh pengguna.',
        commandPreview: 'dialog.showOpenDialog',
        data: null,
        timestamp: new Date().toISOString(),
      };
    }

    const filePath = result.filePaths[0];
    const stat = await fs.stat(filePath);
    if (stat.size > 2 * 1024 * 1024) {
      throw new Error('Ukuran file backup melebihi batas aman 2 MB.');
    }

    const content = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(content);
    const validated = validateBackupSnapshot(parsed);

    return {
      ok: true,
      mode: 'electron',
      message: `Backup berhasil dibaca dari ${path.basename(filePath)}.`,
      commandPreview: filePath,
      data: validated,
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'electron',
      message: `Gagal memulihkan backup: ${err instanceof Error ? err.message : 'Format JSON tidak valid'}`,
      commandPreview: 'dialog.showOpenDialog',
      data: null,
      timestamp: new Date().toISOString(),
    };
  }
}
