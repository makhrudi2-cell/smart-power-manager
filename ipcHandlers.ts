import { app, ipcMain, Notification, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import type { BackendResponse, PersistentTimerInput } from '../types/windows';
import {
  exportConfigBackupDialog,
  importConfigBackupDialog,
  loadConfigSafe,
  saveConfigAtomic,
} from './configStore';
import { cancelWindowsShutdown, executeWindowsPowerAction } from './powerService';
import {
  listRegisteredWindowsTasks,
  registerPersistentTimerTask,
  removeWindowsScheduleTask,
  syncShutdownScheduleTask,
  syncWakeScheduleTask,
  syncWeeklyRulesToWindows,
} from './taskSchedulerService';
import { isValidPowerAction, sanitizeTextLabel } from './validation';
import { runWakeDiagnostics } from './wakeDiagnosticsService';

function assertTrustedSender(event: IpcMainInvokeEvent, mainWindow: BrowserWindow | null): void {
  if (!mainWindow || event.sender.id !== mainWindow.webContents.id) {
    throw new Error('Permintaan IPC berasal dari konteks yang tidak diizinkan.');
  }
}

export function registerPowerIpcHandlers(getMainWindow: () => BrowserWindow | null): void {
  // 1. Aksi Daya Langsung (Shutdown, Restart, Sleep, Hibernate, Cancel)
  ipcMain.handle('power:execute', async (event, payload: { action?: unknown; options?: unknown }) => {
    assertTrustedSender(event, getMainWindow());
    return executeWindowsPowerAction(payload?.action, payload?.options);
  });

  ipcMain.handle('power:cancel', async (event) => {
    assertTrustedSender(event, getMainWindow());
    // Hapus juga timer Task Scheduler jika sedang aktif
    await removeWindowsScheduleTask('timer');
    return cancelWindowsShutdown();
  });

  // 2. Penjadwalan Windows Task Scheduler (Anti-duplikasi via -Force)
  ipcMain.handle('scheduler:sync-shutdown', async (event, schedule: unknown) => {
    assertTrustedSender(event, getMainWindow());
    return syncShutdownScheduleTask(schedule);
  });

  ipcMain.handle('scheduler:sync-wake', async (event, schedule: unknown) => {
    assertTrustedSender(event, getMainWindow());
    return syncWakeScheduleTask(schedule);
  });

  ipcMain.handle(
    'scheduler:sync-weekly',
    async (event, payload: { rules?: unknown; forceClose?: unknown }) => {
      assertTrustedSender(event, getMainWindow());
      return syncWeeklyRulesToWindows(payload?.rules, payload?.forceClose === true);
    }
  );

  ipcMain.handle(
    'scheduler:remove-task',
    async (event, payload: { kind?: unknown; id?: unknown }) => {
      assertTrustedSender(event, getMainWindow());
      const kind = payload?.kind;
      if (kind !== 'shutdown' && kind !== 'wake' && kind !== 'timer') {
        return {
          ok: false,
          mode: 'electron',
          message: 'Jenis tugas tidak valid.',
          commandPreview: '-',
          timestamp: new Date().toISOString(),
        } satisfies BackendResponse;
      }
      return removeWindowsScheduleTask(kind, typeof payload?.id === 'string' ? payload.id : undefined);
    }
  );

  ipcMain.handle('scheduler:list-tasks', async (event) => {
    assertTrustedSender(event, getMainWindow());
    return listRegisteredWindowsTasks();
  });

  // 3. Timer Persisten (tetap berjalan walau aplikasi ditutup / Windows restart)
  ipcMain.handle('timer:register', async (event, raw: unknown): Promise<BackendResponse> => {
    assertTrustedSender(event, getMainWindow());
    if (!raw || typeof raw !== 'object') {
      return {
        ok: false,
        mode: 'electron',
        message: 'Data timer tidak valid.',
        commandPreview: '-',
        timestamp: new Date().toISOString(),
      };
    }
    const obj = raw as Record<string, unknown>;
    if (!isValidPowerAction(obj.action)) {
      return {
        ok: false,
        mode: 'electron',
        message: 'Aksi timer tidak diizinkan.',
        commandPreview: '-',
        timestamp: new Date().toISOString(),
      };
    }

    const timer: PersistentTimerInput = {
      id: sanitizeTextLabel(obj.id, 64, 'active-timer'),
      action: obj.action,
      totalSeconds: Math.max(60, Math.min(86_400, Math.floor(Number(obj.totalSeconds) || 60))),
      startedAt: typeof obj.startedAt === 'string' ? obj.startedAt : new Date().toISOString(),
      targetIso: typeof obj.targetIso === 'string' ? obj.targetIso : '',
      label: sanitizeTextLabel(obj.label, 60, 'Timer Daya'),
      warningMinutesBefore: Math.max(1, Math.min(30, Math.floor(Number(obj.warningMinutesBefore) || 3))),
      forceClose: obj.forceClose === true,
    };

    return registerPersistentTimerTask(timer);
  });

  ipcMain.handle('timer:cancel', async (event) => {
    assertTrustedSender(event, getMainWindow());
    await cancelWindowsShutdown();
    return removeWindowsScheduleTask('timer');
  });

  // 4. Diagnostik Wake Timer & RTC BIOS (read-only)
  ipcMain.handle('wake:diagnostics', async (event) => {
    assertTrustedSender(event, getMainWindow());
    return runWakeDiagnostics();
  });

  // 5. Penyimpanan Konfigurasi Lokal & Backup/Restore
  ipcMain.handle('config:load', async (event) => {
    assertTrustedSender(event, getMainWindow());
    return loadConfigSafe();
  });

  ipcMain.handle('config:save', async (event, snapshot: unknown) => {
    assertTrustedSender(event, getMainWindow());
    return saveConfigAtomic(snapshot);
  });

  ipcMain.handle('config:export-backup', async (event, snapshot: unknown) => {
    assertTrustedSender(event, getMainWindow());
    return exportConfigBackupDialog(snapshot);
  });

  ipcMain.handle('config:import-backup', async (event) => {
    assertTrustedSender(event, getMainWindow());
    return importConfigBackupDialog();
  });

  // 6. Auto-start Windows (Login Item) & Notifikasi Native
  ipcMain.handle('system:get-login-item', async (event): Promise<BackendResponse<{ openAtLogin: boolean }>> => {
    assertTrustedSender(event, getMainWindow());
    const settings = app.getLoginItemSettings();
    return {
      ok: true,
      mode: 'electron',
      message: settings.openAtLogin
        ? 'Aplikasi diatur berjalan otomatis saat Windows dimulai.'
        : 'Auto-start Windows saat ini nonaktif.',
      commandPreview: 'app.getLoginItemSettings()',
      data: { openAtLogin: settings.openAtLogin },
      timestamp: new Date().toISOString(),
    };
  });

  ipcMain.handle(
    'system:set-login-item',
    async (event, openAtLogin: unknown): Promise<BackendResponse<{ openAtLogin: boolean }>> => {
      assertTrustedSender(event, getMainWindow());
      const enabled = openAtLogin === true;
      app.setLoginItemSettings({
        openAtLogin: enabled,
        args: ['--minimized'],
      });
      return {
        ok: true,
        mode: 'electron',
        message: enabled
          ? 'Aplikasi akan otomatis berjalan di System Tray saat Windows dimulai.'
          : 'Auto-start saat Windows dimulai telah dinonaktifkan.',
        commandPreview: `app.setLoginItemSettings({ openAtLogin: ${enabled} })`,
        data: { openAtLogin: enabled },
        timestamp: new Date().toISOString(),
      };
    }
  );

  ipcMain.handle(
    'system:notify',
    async (event, payload: { title?: unknown; body?: unknown }): Promise<BackendResponse> => {
      assertTrustedSender(event, getMainWindow());
      if (Notification.isSupported()) {
        new Notification({
          title: sanitizeTextLabel(payload?.title, 80, 'SMART POWER MANAGER'),
          body: sanitizeTextLabel(payload?.body, 220, ''),
        }).show();
      }
      return {
        ok: true,
        mode: 'electron',
        message: 'Notifikasi Windows ditampilkan.',
        commandPreview: 'Electron Notification',
        timestamp: new Date().toISOString(),
      };
    }
  );

  ipcMain.handle('system:get-info', async (event) => {
    assertTrustedSender(event, getMainWindow());
    return {
      ok: true,
      mode: 'electron' as const,
      message: 'Informasi runtime Electron berhasil diambil.',
      commandPreview: 'process.platform / app.getVersion()',
      data: {
        platform: process.platform,
        arch: process.arch,
        appVersion: app.getVersion(),
        electronVersion: process.versions.electron,
        userDataPath: app.getPath('userData'),
        isPackaged: app.isPackaged,
      },
      timestamp: new Date().toISOString(),
    };
  });
}
