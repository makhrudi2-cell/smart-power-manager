import {
  ArrowRight,
  BellRing,
  Moon,
  Pause,
  Play,
  Power,
  RotateCcw,
  Snowflake,
  XCircle,
} from 'lucide-react';
import { LENOVO_V14_SPECS, POWER_ACTION_META } from '../config/laptop';
import type {
  ActiveTimer,
  ActivityLog,
  NavPageId,
  PowerActionType,
  WeeklyRule,
} from '../types/power';
import {
  formatClockTime,
  formatCountdown,
  formatHumanDuration,
  formatIndonesianDate,
  formatOccurrenceLabel,
  formatShortDateTime,
  type NextEventInfo,
} from '../utils/time';

interface DashboardPageProps {
  now: Date;
  activeTimer: ActiveTimer | null;
  nextShutdown: NextEventInfo | null;
  nextWake: NextEventInfo | null;
  todayWeeklyRule: WeeklyRule;
  recentLogs: ActivityLog[];
  activeShutdownCount: number;
  activeWakeCount: number;
  isElectron: boolean;
  onQuickAction: (action: PowerActionType) => void;
  onTogglePauseTimer: () => void;
  onCancelTimer: () => void;
  onTestWarning: () => void;
  onNavigate: (page: NavPageId) => void;
}

const QUICK_ACTIONS: Array<{
  type: PowerActionType;
  icon: typeof Power;
  buttonStyle: string;
}> = [
  {
    type: 'shutdown',
    icon: Power,
    buttonStyle: 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]',
  },
  {
    type: 'restart',
    icon: RotateCcw,
    buttonStyle: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]',
  },
  {
    type: 'sleep',
    icon: Moon,
    buttonStyle: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] hover:bg-[#DCFCE7]',
  },
  {
    type: 'hibernate',
    icon: Snowflake,
    buttonStyle: 'border-[#CBD5E1] bg-[#F2F5FA] text-[#0F1F3D] hover:bg-[#E2E8F0]',
  },
];

export function DashboardPage({
  now,
  activeTimer,
  nextShutdown,
  nextWake,
  todayWeeklyRule,
  recentLogs,
  activeShutdownCount,
  activeWakeCount,
  isElectron,
  onQuickAction,
  onTogglePauseTimer,
  onCancelTimer,
  onTestWarning,
  onNavigate,
}: DashboardPageProps) {
  const timerProgress = activeTimer
    ? Math.max(
        0,
        Math.min(
          100,
          ((activeTimer.totalSeconds - activeTimer.remainingSeconds) /
            Math.max(1, activeTimer.totalSeconds)) *
            100
        )
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Bagian Utama: Jam Real-Time & Timer Hitung Mundur */}
      <section className="rounded-xl bg-[#0F1F3D] px-6 py-7 text-white sm:px-8 sm:py-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="text-[12px] font-medium text-[#9FB3CE]">
              Waktu Sistem · {formatIndonesianDate(now)}
            </div>
            <div className="mt-2 font-mono text-[44px] font-bold leading-none tracking-tight text-white sm:text-[58px] tabular-nums">
              {formatClockTime(now)}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#C4D3E8]">
              <span>{LENOVO_V14_SPECS.model}</span>
              <span aria-hidden="true">·</span>
              <span>{LENOVO_V14_SPECS.os}</span>
              <span aria-hidden="true">·</span>
              <span>BIOS {LENOVO_V14_SPECS.biosVersion}</span>
            </div>
          </div>

          <div className="border-t border-white/15 pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#9FB3CE]">
                {activeTimer ? 'Timer Hitung Mundur Aktif' : 'Hitung Mundur Berikutnya'}
              </span>
              {activeTimer && (
                <span className="text-[12px] font-semibold text-[#4ADE80]">
                  {activeTimer.paused ? 'Dijeda' : 'Berjalan'}
                </span>
              )}
            </div>

            {activeTimer ? (
              <>
                <div className="mt-2 font-mono text-[38px] font-bold leading-none text-[#4ADE80] sm:text-[44px] tabular-nums">
                  {formatCountdown(activeTimer.remainingSeconds)}
                </div>
                <div className="mt-2 text-[13px] text-[#C4D3E8]">
                  {activeTimer.label} · Aksi {POWER_ACTION_META[activeTimer.action].label}
                </div>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full bg-[#22C55E] transition-all duration-300"
                    style={{ width: `${timerProgress}%` }}
                  />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onTogglePauseTimer}
                    className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap"
                  >
                    {activeTimer.paused ? (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Lanjutkan
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        Jeda
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onCancelTimer}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#991B1B] whitespace-nowrap"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Batalkan Timer
                  </button>
                </div>
              </>
            ) : nextShutdown ? (
              <>
                <div className="mt-2 font-mono text-[38px] font-bold leading-none text-white sm:text-[44px] tabular-nums">
                  {formatCountdown(nextShutdown.secondsRemaining)}
                </div>
                <div className="mt-2 text-[13px] text-[#C4D3E8]">
                  Menuju {nextShutdown.label} ({POWER_ACTION_META[nextShutdown.action ?? 'shutdown'].label})
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('timer')}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#15803D] whitespace-nowrap"
                  >
                    Atur Timer Cepat
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onTestWarning}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-white/10 whitespace-nowrap"
                  >
                    <BellRing className="h-3.5 w-3.5" />
                    Uji Notifikasi
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mt-2 font-mono text-[38px] font-bold leading-none text-[#9FB3CE] tabular-nums">
                  00:00:00
                </div>
                <div className="mt-2 text-[13px] text-[#C4D3E8]">
                  Belum ada timer atau jadwal mati aktif.
                </div>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('timer')}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#15803D] whitespace-nowrap"
                  >
                    Mulai Timer
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Baris Ringkasan 4 Kolom */}
      <section
        aria-label="Ringkasan status daya"
        className="grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-5 sm:border-b sm:border-r sm:border-[#E2E8F0] lg:border-b-0 lg:border-r-0">
          <div className="text-[12px] font-medium text-[#64748B]">
            Jadwal Shutdown Berikutnya
          </div>
          <div className="mt-1.5 text-[18px] font-bold text-[#0F1F3D] tabular-nums">
            {nextShutdown ? formatOccurrenceLabel(nextShutdown.date, now) : 'Tidak ada'}
          </div>
          <div className="mt-1 text-[12.5px] text-[#475569]">
            {nextShutdown
              ? `${nextShutdown.label} · ${formatHumanDuration(nextShutdown.secondsRemaining)} lagi`
              : `${activeShutdownCount} jadwal tersimpan nonaktif`}
          </div>
        </div>

        <div className="p-5 sm:border-b sm:border-[#E2E8F0] lg:border-b-0">
          <div className="text-[12px] font-medium text-[#64748B]">
            Jadwal Bangun Berikutnya
          </div>
          <div className="mt-1.5 text-[18px] font-bold text-[#15803D] tabular-nums">
            {nextWake ? formatOccurrenceLabel(nextWake.date, now) : 'Tidak ada'}
          </div>
          <div className="mt-1 text-[12.5px] text-[#475569]">
            {nextWake
              ? `${nextWake.label} · dari Sleep jika didukung`
              : `${activeWakeCount} Wake Timer aktif`}
          </div>
        </div>

        <div className="p-5 sm:border-r sm:border-[#E2E8F0] lg:border-r-0">
          <div className="text-[12px] font-medium text-[#64748B]">
            Jadwal Aktif Total
          </div>
          <div className="mt-1.5 text-[18px] font-bold text-[#0F1F3D] tabular-nums">
            {activeShutdownCount + activeWakeCount} Aturan
          </div>
          <div className="mt-1 text-[12.5px] text-[#475569]">
            {activeShutdownCount} jadwal mati · {activeWakeCount} jadwal bangun
          </div>
        </div>

        <div className="p-5">
          <div className="text-[12px] font-medium text-[#64748B]">
            Status Sistem & Integrasi
          </div>
          <div className="mt-1.5 text-[18px] font-bold text-[#0F1F3D]">
            {isElectron ? 'Mode Desktop' : 'Mode DEMO'}
          </div>
          <div className="mt-1 text-[12.5px] text-[#475569]">
            {isElectron
              ? 'Terhubung ke jembatan Windows'
              : 'Simulasi antarmuka · RAM hemat (i3 / 4 GB)'}
          </div>
        </div>
      </section>

      {/* Aksi Cepat Daya */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F1F3D]">
              Aksi Daya Cepat
            </h2>
            <p className="text-[13px] text-[#64748B]">
              Seluruh tombol menampilkan konfirmasi dan menjalankan simulasi aman (DEMO) di browser.
            </p>
          </div>
          <span className="text-[12px] font-medium text-[#64748B]">
            HTML biasa tidak mematikan laptop secara langsung
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACTIONS.map(({ type, icon: Icon, buttonStyle }) => {
            const meta = POWER_ACTION_META[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => onQuickAction(type)}
                className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F1F3D] ${buttonStyle}`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="font-mono text-[11px] opacity-75">DEMO</span>
                </div>
                <span className="mt-3 text-[15px] font-semibold">{meta.label} Sekarang</span>
                <span className="mt-1 text-[12px] leading-snug opacity-85">
                  {meta.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bawah 2 Kolom Seimbang: Rutinitas Hari Ini & Riwayat Terbaru */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[#0F1F3D]">
              Rutinitas Hari Ini ({todayWeeklyRule.label})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('weekly-schedule')}
              className="text-[12.5px] font-semibold text-[#15803D] hover:text-[#166534] whitespace-nowrap"
            >
              Atur Mingguan
            </button>
          </div>

          <dl className="mt-5 divide-y divide-[#F1F5F9] text-[13.5px]">
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#475569]">Jadwal Bangun (Sleep)</dt>
              <dd className="font-mono font-semibold text-[#0F1F3D] tabular-nums">
                {todayWeeklyRule.wakeEnabled ? todayWeeklyRule.wakeTime : 'Nonaktif'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#475569]">
                Jadwal Mati ({POWER_ACTION_META[todayWeeklyRule.shutdownAction].label})
              </dt>
              <dd className="font-mono font-semibold text-[#0F1F3D] tabular-nums">
                {todayWeeklyRule.shutdownEnabled ? todayWeeklyRule.shutdownTime : 'Nonaktif'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#475569]">Tipe Mesin</dt>
              <dd className="font-medium text-[#0F1F3D] tabular-nums">
                {LENOVO_V14_SPECS.machineType} · {LENOVO_V14_SPECS.biosVersion}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#475569]">Prosesor / RAM</dt>
              <dd className="font-medium text-[#0F1F3D]">
                Core i3-1005G1 · 4 GB
              </dd>
            </div>
          </dl>

          <div className="mt-auto pt-4 text-[12.5px] text-[#64748B]">
            Catatan: Penjadwalan otomatis nyata membutuhkan aplikasi desktop Electron + Windows Task Scheduler.
          </div>
        </section>

        <section className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[#0F1F3D]">
              Aktivitas Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('activity-history')}
              className="text-[12.5px] font-semibold text-[#15803D] hover:text-[#166534] whitespace-nowrap"
            >
              Lihat Semua
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <p className="mt-6 text-[13.5px] text-[#64748B]">
              Belum ada aktivitas tercatat. Mulai timer atau buat jadwal untuk melihat riwayat.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#F1F5F9]">
              {recentLogs.slice(0, 5).map((log) => (
                <li key={log.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-semibold text-[#0F1F3D]">
                      {log.title}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[12.5px] text-[#64748B]">
                      {log.detail}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-[11.5px] text-[#64748B] tabular-nums">
                      {formatShortDateTime(log.timestamp)}
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-medium capitalize text-[#475569]">
                      {log.status}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
