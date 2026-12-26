import { contextBridge, ipcRenderer } from 'electron';

/**
 * Preload script aman:
 * - contextIsolation: true
 * - nodeIntegration: false
 * - sandbox: true
 * Hanya membuka kanal IPC tervalidasi di window.powerBridge tanpa mengekspos Node.js.
 */
const powerBridge = {
  isElectron: true,

  // Aksi daya langsung
  executePowerAction: (
    action: string,
    options?: { delaySeconds?: number; force?: boolean; comment?: string }
  ) => ipcRenderer.invoke('power:execute', { action, options }),

  cancelScheduledShutdown: () => ipcRenderer.invoke('power:cancel'),

  // Penjadwalan Windows Task Scheduler
  syncShutdownSchedule: (schedule: unknown) =>
    ipcRenderer.invoke('scheduler:sync-shutdown', schedule),

  registerWakeTimer: (schedule: unknown) =>
    ipcRenderer.invoke('scheduler:sync-wake', schedule),

  syncWeeklyRules: (rules: unknown, forceClose: boolean) =>
    ipcRenderer.invoke('scheduler:sync-weekly', { rules, forceClose }),

  removeScheduledTask: (kind: 'shutdown' | 'wake' | 'timer', id?: string) =>
    ipcRenderer.invoke('scheduler:remove-task', { kind, id }),

  listRegisteredTasks: () => ipcRenderer.invoke('scheduler:list-tasks'),

  // Timer persisten berbasis Task Scheduler
  registerPersistentTimer: (timer: unknown) =>
    ipcRenderer.invoke('timer:register', timer),

  cancelPersistentTimer: () => ipcRenderer.invoke('timer:cancel'),

  // Diagnostik Wake Timer & RTC BIOS (read-only)
  runWakeDiagnostics: () => ipcRenderer.invoke('wake:diagnostics'),

  checkWakeSupport: async () => {
    const res = await ipcRenderer.invoke('wake:diagnostics');
    return {
      supported: Boolean(res?.data?.sleepSupported),
      message: String(res?.message ?? 'Diagnostik selesai.'),
      commandPreview: String(res?.commandPreview ?? 'powercfg /a && powercfg /waketimers'),
      report: res?.data ?? null,
    };
  },

  // Penyimpanan lokal aman & backup/restore
  loadConfig: () => ipcRenderer.invoke('config:load'),
  saveConfig: (snapshot: unknown) => ipcRenderer.invoke('config:save', snapshot),
  exportBackup: (snapshot: unknown) => ipcRenderer.invoke('config:export-backup', snapshot),
  importBackup: () => ipcRenderer.invoke('config:import-backup'),

  // Auto-start Windows & info sistem
  getLoginItemSettings: () => ipcRenderer.invoke('system:get-login-item'),
  setLoginItemSettings: (openAtLogin: boolean) =>
    ipcRenderer.invoke('system:set-login-item', openAtLogin),
  showNotification: (title: string, body: string) =>
    ipcRenderer.invoke('system:notify', { title, body }),
  getRuntimeInfo: () => ipcRenderer.invoke('system:get-info'),
};

contextBridge.exposeInMainWorld('powerBridge', powerBridge);
