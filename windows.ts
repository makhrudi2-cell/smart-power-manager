export type PowerActionType = 'shutdown' | 'restart' | 'sleep' | 'hibernate';

export type ScheduleFrequency = 'daily' | 'once' | 'weekdays' | 'weekends';

export type WakeMode = 'sleep_resume' | 'hibernate_resume' | 'bios_rtc_info';

export interface BackendResponse<T = undefined> {
  ok: boolean;
  mode: 'electron';
  message: string;
  commandPreview: string;
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  data?: T;
  timestamp: string;
}

export interface ValidatedPowerOptions {
  delaySeconds: number;
  force: boolean;
  comment: string;
}

export interface ShutdownScheduleInput {
  id: string;
  label: string;
  time: string;
  action: PowerActionType;
  frequency: ScheduleFrequency;
  targetDate?: string;
  enabled: boolean;
  notifyBeforeMin: number;
  forceClose: boolean;
}

export interface WakeScheduleInput {
  id: string;
  label: string;
  time: string;
  frequency: ScheduleFrequency;
  mode: WakeMode;
  enabled: boolean;
  requireAcPower: boolean;
  note: string;
}

export interface PersistentTimerInput {
  id: string;
  action: PowerActionType;
  totalSeconds: number;
  startedAt: string;
  targetIso: string;
  label: string;
  warningMinutesBefore: number;
  forceClose: boolean;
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

export interface WeeklyRuleInput {
  day: string;
  label: string;
  shortLabel: string;
  jsDayIndex: number;
  wakeEnabled: boolean;
  wakeTime: string;
  shutdownEnabled: boolean;
  shutdownTime: string;
  shutdownAction: PowerActionType;
}

export interface AppConfigSnapshot {
  version: number;
  savedAt: string;
  shutdownSchedules: ShutdownScheduleInput[];
  wakeSchedules: WakeScheduleInput[];
  weeklyRules: WeeklyRuleInput[];
  activeTimer: (PersistentTimerInput & { remainingSeconds: number; paused: boolean; warningTriggered: boolean }) | null;
  activityLogs: Array<{
    id: string;
    timestamp: string;
    category: string;
    title: string;
    detail: string;
    status: string;
    commandPreview?: string;
  }>;
  settings: {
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
  };
}
