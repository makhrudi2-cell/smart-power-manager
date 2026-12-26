import type {
  ActivityLog,
  LaptopSpecs,
  PowerActionType,
  PowerManagerState,
  PowerSettings,
  ScheduleFrequency,
  ShutdownSchedule,
  WakeSchedule,
  WeeklyRule,
} from '../types/power';

export const LENOVO_V14_SPECS: LaptopSpecs = {
  brand: 'Lenovo',
  model: 'Lenovo V14-IIL',
  machineType: '82C4',
  biosVersion: 'DKCN49WW',
  processor: 'Intel Core i3-1005G1 (Gen 10, hingga 3.4 GHz)',
  ram: '4 GB DDR4',
  os: 'Windows 11 Pro 64-bit',
  architecture: 'x64 (UEFI)',
  wakeTimerStatus: 'Sleep (S3) bersyarat — perlu pengecekan Windows',
};

export const TIMER_PRESETS_MINUTES = [5, 10, 15, 30, 60, 90, 120] as const;

export const POWER_ACTION_META: Record<
  PowerActionType,
  {
    label: string;
    shortLabel: string;
    description: string;
    windowsFlag: string;
    accentText: string;
    accentBg: string;
  }
> = {
  shutdown: {
    label: 'Shutdown',
    shortLabel: 'Matikan',
    description: 'Menutup seluruh aplikasi dan mematikan daya laptop sepenuhnya.',
    windowsFlag: 'shutdown /s',
    accentText: 'text-[#B91C1C]',
    accentBg: 'bg-[#FEF2F2]',
  },
  restart: {
    label: 'Restart',
    shortLabel: 'Muat Ulang',
    description: 'Memulai ulang sistem Windows 11 Pro secara bersih.',
    windowsFlag: 'shutdown /r',
    accentText: 'text-[#B45309]',
    accentBg: 'bg-[#FFFBEB]',
  },
  sleep: {
    label: 'Sleep',
    shortLabel: 'Tidur',
    description: 'Mode hemat daya cepat. Paling sesuai untuk fitur Wake Timer Windows.',
    windowsFlag: 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0',
    accentText: 'text-[#15803D]',
    accentBg: 'bg-[#F0FDF4]',
  },
  hibernate: {
    label: 'Hibernate',
    shortLabel: 'Hibernasi',
    description: 'Menyimpan sesi kerja ke penyimpanan lalu mematikan daya penuh.',
    windowsFlag: 'shutdown /h',
    accentText: 'text-[#0F1F3D]',
    accentBg: 'bg-[#F2F5FA]',
  },
};

export const FREQUENCY_LABELS: Record<ScheduleFrequency, string> = {
  daily: 'Setiap hari',
  weekdays: 'Hari kerja (Sen–Jum)',
  weekends: 'Akhir pekan (Sab–Min)',
  once: 'Sekali saja',
};

export const DEFAULT_SETTINGS: PowerSettings = {
  warningMinutesBefore: 3,
  soundAlertEnabled: true,
  browserNotificationEnabled: false,
  defaultQuickAction: 'shutdown',
  forceCloseApps: false,
  requireAcForWake: true,
  confirmBeforeAction: true,
  autoStartSimulationNotice: true,
  batterySafeShutdownPercent: 15,
};

export const DEFAULT_WEEKLY_RULES: WeeklyRule[] = [
  {
    day: 'senin',
    label: 'Senin',
    shortLabel: 'Sen',
    jsDayIndex: 1,
    wakeEnabled: true,
    wakeTime: '07:30',
    shutdownEnabled: true,
    shutdownTime: '22:00',
    shutdownAction: 'shutdown',
  },
  {
    day: 'selasa',
    label: 'Selasa',
    shortLabel: 'Sel',
    jsDayIndex: 2,
    wakeEnabled: true,
    wakeTime: '07:30',
    shutdownEnabled: true,
    shutdownTime: '22:00',
    shutdownAction: 'shutdown',
  },
  {
    day: 'rabu',
    label: 'Rabu',
    shortLabel: 'Rab',
    jsDayIndex: 3,
    wakeEnabled: true,
    wakeTime: '07:30',
    shutdownEnabled: true,
    shutdownTime: '22:00',
    shutdownAction: 'shutdown',
  },
  {
    day: 'kamis',
    label: 'Kamis',
    shortLabel: 'Kam',
    jsDayIndex: 4,
    wakeEnabled: true,
    wakeTime: '07:30',
    shutdownEnabled: true,
    shutdownTime: '22:00',
    shutdownAction: 'shutdown',
  },
  {
    day: 'jumat',
    label: 'Jumat',
    shortLabel: 'Jum',
    jsDayIndex: 5,
    wakeEnabled: true,
    wakeTime: '07:30',
    shutdownEnabled: true,
    shutdownTime: '22:30',
    shutdownAction: 'shutdown',
  },
  {
    day: 'sabtu',
    label: 'Sabtu',
    shortLabel: 'Sab',
    jsDayIndex: 6,
    wakeEnabled: false,
    wakeTime: '09:00',
    shutdownEnabled: true,
    shutdownTime: '23:00',
    shutdownAction: 'sleep',
  },
  {
    day: 'minggu',
    label: 'Minggu',
    shortLabel: 'Min',
    jsDayIndex: 0,
    wakeEnabled: false,
    wakeTime: '09:00',
    shutdownEnabled: true,
    shutdownTime: '21:30',
    shutdownAction: 'hibernate',
  },
];

export const DEFAULT_SHUTDOWN_SCHEDULES: ShutdownSchedule[] = [
  {
    id: 'demo-sd-1',
    label: 'Shutdown Malam Kerja',
    time: '22:00',
    action: 'shutdown',
    frequency: 'weekdays',
    enabled: true,
    notifyBeforeMin: 5,
    forceClose: false,
    createdAt: '2026-12-20T08:00:00.000Z',
  },
  {
    id: 'demo-sd-2',
    label: 'Sleep Istirahat Siang',
    time: '12:30',
    action: 'sleep',
    frequency: 'daily',
    enabled: true,
    notifyBeforeMin: 2,
    forceClose: false,
    createdAt: '2026-12-21T09:15:00.000Z',
  },
  {
    id: 'demo-sd-3',
    label: 'Hibernate Akhir Pekan',
    time: '23:00',
    action: 'hibernate',
    frequency: 'weekends',
    enabled: false,
    notifyBeforeMin: 3,
    forceClose: false,
    createdAt: '2026-12-22T11:30:00.000Z',
  },
];

export const DEFAULT_WAKE_SCHEDULES: WakeSchedule[] = [
  {
    id: 'demo-wk-1',
    label: 'Bangun Pagi Kerja (dari Sleep)',
    time: '07:30',
    frequency: 'weekdays',
    mode: 'sleep_resume',
    enabled: true,
    requireAcPower: true,
    note: 'Membutuhkan Windows Allow Wake Timers aktif dan laptop terhubung charger.',
    createdAt: '2026-12-20T08:05:00.000Z',
  },
  {
    id: 'demo-wk-2',
    label: 'Bangun Sore Sinkronisasi',
    time: '13:30',
    frequency: 'daily',
    mode: 'sleep_resume',
    enabled: false,
    requireAcPower: true,
    note: 'Opsi simulasi Task Scheduler WakeToRun dari kondisi Sleep.',
    createdAt: '2026-12-22T14:00:00.000Z',
  },
];

export function createInitialLogs(): ActivityLog[] {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  return [
    {
      id: 'demo-log-1',
      timestamp: minsAgo(12),
      category: 'sistem',
      title: 'Inisialisasi profil perangkat Lenovo V14-IIL',
      detail: 'Mode DEMO aktif. Machine Type 82C4, BIOS DKCN49WW, RAM 4 GB, Windows 11 Pro 64-bit.',
      status: 'info',
    },
    {
      id: 'demo-log-2',
      timestamp: minsAgo(48),
      category: 'jadwal-mati',
      title: 'Jadwal "Shutdown Malam Kerja" dimuat',
      detail: 'Aksi Shutdown pukul 22:00 (Hari kerja · Sen–Jum), peringatan 5 menit sebelumnya.',
      status: 'aktif',
      commandPreview: 'schtasks /Create /SC WEEKLY /D MON,TUE,WED,THU,FRI /TN "SPM_Shutdown_Malam" /TR "shutdown /s /t 60" /ST 22:00',
    },
    {
      id: 'demo-log-3',
      timestamp: minsAgo(135),
      category: 'jadwal-hidup',
      title: 'Jadwal bangun pagi dari Sleep dimuat',
      detail: 'Target pukul 07:30 (Sen–Jum). Menunggu verifikasi dukungan Wake Timer di Windows 11 Pro.',
      status: 'peringatan',
      commandPreview: 'powercfg /waketimers',
    },
    {
      id: 'demo-log-4',
      timestamp: minsAgo(310),
      category: 'timer',
      title: 'Simulasi timer 30 menit dibatalkan',
      detail: 'Pengguna membatalkan hitung mundur Sleep saat sisa waktu 14 menit 20 detik.',
      status: 'dibatalkan',
      commandPreview: 'shutdown /a',
    },
    {
      id: 'demo-log-5',
      timestamp: minsAgo(780),
      category: 'aksi-cepat',
      title: 'Simulasi aksi Sleep dijalankan',
      detail: 'Simulasi perintah hemat daya dijalankan dalam mode DEMO (tidak memengaruhi perangkat).',
      status: 'simulasi',
      commandPreview: 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0',
    },
  ];
}

export function createDefaultState(): PowerManagerState {
  return {
    shutdownSchedules: DEFAULT_SHUTDOWN_SCHEDULES,
    wakeSchedules: DEFAULT_WAKE_SCHEDULES,
    weeklyRules: DEFAULT_WEEKLY_RULES,
    activeTimer: null,
    activityLogs: createInitialLogs(),
    settings: DEFAULT_SETTINGS,
  };
}
