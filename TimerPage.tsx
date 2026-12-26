import { useState } from 'react';
import { BellRing, Clock, Pause, Play, Plus, XCircle } from 'lucide-react';
import { POWER_ACTION_META, TIMER_PRESETS_MINUTES } from '../config/laptop';
import { buildPowerCommandPreview } from '../services/powerBridge';
import type { ActiveTimer, PowerActionType } from '../types/power';
import { formatCountdown, formatShortDateTime } from '../utils/time';

interface TimerPageProps {
  activeTimer: ActiveTimer | null;
  warningMinutesBefore: number;
  forceCloseApps: boolean;
  isElectron: boolean;
  onStartTimer: (minutes: number, action: PowerActionType, customLabel?: string) => void;
  onTogglePause: () => void;
  onSnooze: (extraMinutes: number) => void;
  onCancel: () => void;
  onTestWarning: () => void;
}

export function TimerPage({
  activeTimer,
  warningMinutesBefore,
  forceCloseApps,
  isElectron,
  onStartTimer,
  onTogglePause,
  onSnooze,
  onCancel,
  onTestWarning,
}: TimerPageProps) {
  const [selectedMinutes, setSelectedMinutes] = useState<number>(30);
  const [customMinutes, setCustomMinutes] = useState<string>('45');
  const [action, setAction] = useState<PowerActionType>('shutdown');
  const [label, setLabel] = useState<string>('');

  const effectiveProgress = activeTimer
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

  const commandPreview = buildPowerCommandPreview(action, {
    delaySeconds: selectedMinutes * 60,
    force: forceCloseApps,
  });

  const handleStartCustom = () => {
    const parsed = Number(customMinutes);
    if (Number.isNaN(parsed) || parsed < 1) return;
    onStartTimer(parsed, action, label);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Panel Kontrol Hitung Mundur */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <h1 className="text-[20px] font-bold tracking-tight text-[#0F1F3D]">
            Timer Daya Otomatis
          </h1>
          <p className="mt-1 text-[13.5px] text-[#64748B]">
            {isElectron
              ? 'Timer didaftarkan ke Windows Task Scheduler sehingga tetap aktif meskipun jendela aplikasi ditutup atau Windows direstart.'
              : 'Pilih durasi cepat (5, 10, 15, 30, 60, 90, atau 120 menit). Saat berjalan sebagai Electron di Windows 11, timer otomatis menggunakan Task Scheduler.'}
          </p>

          {/* Pilih Aksi */}
          <div className="mt-6">
            <div className="mb-2 text-[12.5px] font-semibold text-[#0F1F3D]">
              Aksi saat timer habis
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['shutdown', 'restart', 'sleep', 'hibernate'] as PowerActionType[]).map(
                (type) => {
                  const active = action === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setAction(type)}
                      className={`rounded-lg border px-3 py-2.5 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#0F1F3D] bg-[#0F1F3D] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {POWER_ACTION_META[type].label}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* Preset Menit */}
          <div className="mt-6">
            <div className="mb-2 text-[12.5px] font-semibold text-[#0F1F3D]">
              Pilihan Timer Cepat
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {TIMER_PRESETS_MINUTES.map((mins) => {
                const isSelected = selectedMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setSelectedMinutes(mins);
                      onStartTimer(mins, action, label);
                    }}
                    className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] ${
                      isSelected
                        ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F1F3D] hover:border-[#0F1F3D] hover:bg-white'
                    }`}
                  >
                    <span className="font-mono text-[20px] font-bold tabular-nums">
                      {mins}
                    </span>
                    <span className="text-[11.5px] font-medium opacity-80">menit</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Durasi Kustom */}
          <div className="mt-6 border-t border-[#F1F5F9] pt-5">
            <div className="mb-3 text-[12.5px] font-semibold text-[#0F1F3D]">
              Atau gunakan durasi kustom
            </div>
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Label opsional (mis: Selesai unduh)"
                  className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] placeholder:text-[#94A3B8] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
                />
              </div>
              <div className="sm:col-span-3">
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    aria-label="Durasi kustom dalam menit"
                    className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white pl-3 pr-14 font-mono text-[13.5px] text-[#0F1F3D] tabular-nums focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-[#64748B]">
                    menit
                  </span>
                </div>
              </div>
              <div className="sm:col-span-4">
                <button
                  type="button"
                  onClick={handleStartCustom}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#15803D] whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  Mulai Kustom
                </button>
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <div className="text-[11.5px] font-medium text-[#64748B]">
              Pratinjau perintah Windows (Electron nantinya):
            </div>
            <code className="mt-1 block break-all font-mono text-[12px] text-[#0F1F3D]">
              {commandPreview}
            </code>
          </div>
        </section>

        {/* Panel Status Hitung Mundur Saat Ini */}
        <section className="flex flex-col rounded-xl bg-[#0F1F3D] p-6 text-white lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#9FB3CE]">
              Status Timer Saat Ini
            </span>
            <span className="text-[12px] font-semibold text-[#4ADE80]">
              {activeTimer
                ? activeTimer.paused
                  ? 'Dijeda'
                  : 'Aktif · DEMO'
                : 'Siaga'}
            </span>
          </div>

          <div className="my-auto py-8 text-center">
            <div className="font-mono text-[52px] font-bold leading-none tracking-tight tabular-nums sm:text-[60px]">
              {activeTimer ? formatCountdown(activeTimer.remainingSeconds) : '00:00:00'}
            </div>

            {activeTimer ? (
              <>
                <div className="mt-3 text-[14px] font-semibold text-white">
                  {activeTimer.label}
                </div>
                <div className="mt-1 text-[12.5px] text-[#9FB3CE]">
                  Aksi: {POWER_ACTION_META[activeTimer.action].label} · Target{' '}
                  {formatShortDateTime(activeTimer.targetIso)}
                </div>

                <div className="mx-auto mt-6 h-2 w-full max-w-xs overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full bg-[#22C55E] transition-all duration-300"
                    style={{ width: `${effectiveProgress}%` }}
                  />
                </div>
                <div className="mt-2 font-mono text-[11.5px] text-[#9FB3CE] tabular-nums">
                  Berjalan {Math.round(effectiveProgress)}%
                </div>
              </>
            ) : (
              <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed text-[#9FB3CE]">
                Klik salah satu tombol menit di sebelah kiri untuk langsung memulai simulasi hitung mundur.
              </p>
            )}
          </div>

          <div className="space-y-2.5 border-t border-white/15 pt-5">
            {activeTimer ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white/10 px-3 text-[13px] font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                >
                  {activeTimer.paused ? (
                    <>
                      <Play className="h-4 w-4" />
                      Lanjutkan
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4" />
                      Jeda
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onSnooze(5)}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white/10 px-3 text-[13px] font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  +5 Menit
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className="col-span-2 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#B91C1C] px-4 text-[13px] font-semibold text-white hover:bg-[#991B1B] whitespace-nowrap"
                >
                  <XCircle className="h-4 w-4" />
                  Batalkan Timer
                </button>
              </div>
            ) : null}

            <button
              type="button"
              onClick={onTestWarning}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-4 text-[12.5px] font-medium text-[#E2E8F0] hover:bg-white/10 whitespace-nowrap"
            >
              <BellRing className="h-4 w-4" />
              Uji Notifikasi Peringatan ({warningMinutesBefore} mnt sebelum)
            </button>

            <div className="flex items-center justify-center gap-1.5 pt-1 text-[11.5px] text-[#9FB3CE]">
              <Clock className="h-3.5 w-3.5" />
              <span>Peringatan otomatis muncul {warningMinutesBefore} menit sebelum habis.</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
