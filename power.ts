export type NavPageId =
  | 'dashboard'
  | 'shutdown-schedule'
  | 'wake-schedule'
  | 'timer'
  | 'weekly-schedule'
  | 'laptop-settings'
  | 'activity-history'
  | 'help';

export type PowerActionType = 'shutdown' | 'restart' | 'sleep' | 'hibernate';

export type ScheduleFrequency = 'daily' | 'once' | 'weekdays' | 'weekends';

export type WakeMode = 'sleep_resume' | 'hibernate_resume' | 'bios_rtc_info';

export type DayKey =
  | 'senin'
  | 'selasa'
  | 'rabu'
  | 'kamis'
  | 'jumat'
  | 'sabtu'
  | 'minggu';

export interface LaptopSpecs {
  brand: string;
  model: string;
  machineType: string;
  biosVersion: string;
  processor: string;
  ram: string;
  os: string;
  architecture: string;
  wakeTimerStatus: string;
}

export interface ShutdownSchedule {
  id: string;
  label: string;
  time: string; // HH:mm
  action: PowerActionType;
  frequency: ScheduleFrequency;
  targetDate?: string; // YYYY-MM-DD when frequency === 'once'
  enabled: boolean;
  notifyBeforeMin: number;
  forceClose: boolean;
  createdAt: string;
}

export interface WakeSchedule {
  id: string;
  label: string;
  time: string; // HH:mm
  frequency: ScheduleFrequency;
  mode: WakeMode;
  enabled: boolean;
  requireAcPower: boolean;
  note: string;
  createdAt: string;
}

export interface WeeklyRule {
  day: DayKey;
  label: string;
  shortLabel: string;
  jsDayIndex: number; // 0 = Minggu, 1 = Senin, ...
  wakeEnabled: boolean;
  wakeTime: string; // HH:mm
  shutdownEnabled: boolean;
  shutdownTime: string; // HH:mm
  shutdownAction: PowerActionType;
}

export interface ActiveTimer {
  id: string;
  action: PowerActionType;
  totalSeconds: number;
  remainingSeconds: number;
  startedAt: string;
  targetIso: string;
  paused: boolean;
  label: string;
  warningTriggered: boolean;
}

export type ActivityCategory =
  | 'timer'
  | 'jadwal-mati'
  | 'jadwal-hidup'
  | 'mingguan'
  | 'aksi-cepat'
  | 'sistem'
  | 'pengaturan';

export type ActivityStatus = 'simulasi' | 'aktif' | 'dibatalkan' | 'info' | 'peringatan';

export interface ActivityLog {
  id: string;
  timestamp: string;
  category: ActivityCategory;
  title: string;
  detail: string;
  status: ActivityStatus;
  commandPreview?: string;
}

export interface PowerSettings {
  warningMinutesBefore: number;
  soundAlertEnabled: boolean;
  browserNotificationEnabled: boolean;
  defaultQuickAction: PowerActionType;
  forceCloseApps: boolean;
  requireAcForWake: boolean;
  confirmBeforeAction: boolean;
  autoStartSimulationNotice: boolean;
  batterySafeShutdownPercent: number;
  launchAtLogin?: boolean;
  minimizeToTray?: boolean;
}

export interface PowerManagerState {
  shutdownSchedules: ShutdownSchedule[];
  wakeSchedules: WakeSchedule[];
  weeklyRules: WeeklyRule[];
  activeTimer: ActiveTimer | null;
  activityLogs: ActivityLog[];
  settings: PowerSettings;
}

export interface RegisteredWindowsTask {
  taskName: string;
  nextRunTime: string;
  status: string;
  taskToRun: string;
  scheduleType: string;
  category: 'shutdown' | 'wake' | 'timer' | 'reminder' | 'unknown';
}

export interface DiagnosticCommandResult {
  command: string;
  ok: boolean;
  stdout: string;
  stderr: string;
}

export interface WakeDiagnosticsReport {
  timestamp: string;
  platform: string;
  powerStates: DiagnosticCommandResult;
  wakeTimers: DiagnosticCommandResult;
  wakeArmedDevices: DiagnosticCommandResult;
  lastWake: DiagnosticCommandResult;
  sleepSupported: boolean;
  hibernateSupported: boolean;
  fastStartupWarning: boolean;
  rtcShutdownWakeSupported: false;
  summary: string[];
  biosNote: string;
}

export interface ConfigBackupSnapshot extends PowerManagerState {
  version: number;
  savedAt: string;
}

export interface BridgeResult<T = undefined> {
  ok: boolean;
  mode: 'demo' | 'electron';
  message: string;
  commandPreview: string;
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  data?: T;
  timestamp: string;
}

/**
 * Kontrak antarmuka untuk jembatan Electron preload (window.powerBridge).
 * Di mode browser, seluruh aksi berjalan dalam mode DEMO lokal.
 * Di mode Electron Windows 11, preload.ts menghubungkan kontrak ini
 * ke ipcMain dengan validasi ketat dan tanpa nodeIntegration.
 */
export interface ElectronPowerBridge {
  isElectron: boolean;
  executePowerAction: (
    action: PowerActionType,
    options?: { delaySeconds?: number; force?: boolean; comment?: string }
  ) => Promise<BridgeResult>;
  cancelScheduledShutdown: () => Promise<BridgeResult>;
  syncShutdownSchedule?: (schedule: ShutdownSchedule) => Promise<BridgeResult>;
  registerWakeTimer: (schedule: WakeSchedule) => Promise<BridgeResult>;
  syncWeeklyRules?: (rules: WeeklyRule[], forceClose: boolean) => Promise<BridgeResult>;
  removeScheduledTask?: (
    kind: 'shutdown' | 'wake' | 'timer',
    id?: string
  ) => Promise<BridgeResult>;
  listRegisteredTasks?: () => Promise<BridgeResult<RegisteredWindowsTask[]>>;
  registerPersistentTimer?: (timer: {
    id: string;
    action: PowerActionType;
    totalSeconds: number;
    startedAt: string;
    targetIso: string;
    label: string;
    warningMinutesBefore: number;
    forceClose: boolean;
  }) => Promise<BridgeResult>;
  cancelPersistentTimer?: () => Promise<BridgeResult>;
  runWakeDiagnostics?: () => Promise<BridgeResult<WakeDiagnosticsReport>>;
  checkWakeSupport: () => Promise<{
    supported: boolean;
    message: string;
    commandPreview: string;
    report?: WakeDiagnosticsReport | null;
  }>;
  loadConfig?: () => Promise<BridgeResult<ConfigBackupSnapshot | null>>;
  saveConfig?: (snapshot: ConfigBackupSnapshot) => Promise<BridgeResult<{ filePath: string }>>;
  exportBackup?: (snapshot: ConfigBackupSnapshot) => Promise<BridgeResult<{ filePath?: string }>>;
  importBackup?: () => Promise<BridgeResult<ConfigBackupSnapshot | null>>;
  getLoginItemSettings?: () => Promise<BridgeResult<{ openAtLogin: boolean }>>;
  setLoginItemSettings?: (openAtLogin: boolean) => Promise<BridgeResult<{ openAtLogin: boolean }>>;
  showNotification?: (title: string, body: string) => Promise<BridgeResult>;
  getRuntimeInfo?: () => Promise<
    BridgeResult<{
      platform: string;
      arch: string;
      appVersion: string;
      electronVersion: string;
      userDataPath: string;
      isPackaged: boolean;
    }>
  >;
}

declare global {
  interface Window {
    powerBridge?: ElectronPowerBridge;
  }
}
