import { useState, type FormEvent } from 'react';
import { Info, Plus, SearchCheck, Trash2 } from 'lucide-react';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { FREQUENCY_LABELS, LENOVO_V14_SPECS } from '../config/laptop';
import { buildWakePowerCfgCommand } from '../services/powerBridge';
import type {
  ScheduleFrequency,
  WakeDiagnosticsReport,
  WakeMode,
  WakeSchedule,
} from '../types/power';
import { computeNextOccurrenceForSchedule, formatOccurrenceLabel } from '../utils/time';

interface WakeSchedulePageProps {
  now: Date;
  schedules: WakeSchedule[];
  diagnostics: WakeDiagnosticsReport | null;
  isRunningDiagnostics: boolean;
  onRunDiagnostics: () => void;
  onAdd: (payload: Omit<WakeSchedule, 'id' | 'createdAt'>) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

const WAKE_MODE_LABELS: Record<WakeMode, string> = {
  sleep_resume: 'Bangun dari Sleep (S3 Wake Timer)',
  hibernate_resume: 'Bangun dari Hibernate (Bersyarat)',
  bios_rtc_info: 'Bangun dari Shutdown (Tergantung BIOS)',
};

export function WakeSchedulePage({
  now,
  schedules,
  diagnostics,
  isRunningDiagnostics,
  onRunDiagnostics,
  onAdd,
  onToggle,
  onDelete,
}: WakeSchedulePageProps) {
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('07:30');
  const [frequency, setFrequency] = useState<ScheduleFrequency>('weekdays');
  const [mode, setMode] = useState<WakeMode>('sleep_resume');
  const [requireAcPower, setRequireAcPower] = useState(true);
  const [note, setNote] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onAdd({
      label: label.trim() || `Bangun Pagi (${time})`,
      time,
      frequency,
      mode,
      enabled: true,
      requireAcPower,
      note:
        note.trim() ||
        'Memerlukan Allow Wake Timers aktif di Power Options Windows 11 Pro.',
    });
    setLabel('');
    setNote('');
  };

  return (
    <div className="space-y-6">
      {/* Informasi Dukungan Hardware Lenovo V14-IIL */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#0F1F3D]" />
            <div>
              <h1 className="text-[20px] font-bold tracking-tight text-[#0F1F3D]">
                Jadwal Hidup (Wake Timer)
              </h1>
              <p className="mt-1 max-w-3xl text-[13.5px] leading-relaxed text-[#475569]">
                Windows 11 Pro mendukung membangunkan laptop dari kondisi <strong>Sleep</strong> menggunakan Wake Timer apabila perangkat terhubung ke daya listrik (AC) dan opsi <em>Allow wake timers</em> diaktifkan. Pada <strong>{LENOVO_V14_SPECS.model} (BIOS {LENOVO_V14_SPECS.biosVersion})</strong>, menyalakan laptop dari kondisi <strong>Shutdown total (S5)</strong> tidak didukung oleh Task Scheduler tanpa fitur RTC Power On di BIOS.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isRunningDiagnostics}
            onClick={onRunDiagnostics}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#0F1F3D] px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#172C54] disabled:opacity-60 whitespace-nowrap"
          >
            <SearchCheck className="h-4 w-4" />
            {isRunningDiagnostics ? 'Memeriksa...' : 'Jalankan Diagnostik Wake'}
          </button>
        </div>

        {diagnostics && (
          <div className="mt-5 space-y-4 border-t border-[#E2E8F0] pt-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12.5px]">
                <div className="text-[#64748B]">Mode Sleep (S3 / S0)</div>
                <div className="mt-1 font-semibold text-[#0F1F3D]">
                  {diagnostics.sleepSupported ? 'Didukung Windows' : 'Belum terdeteksi / Mode Browser'}
                </div>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12.5px]">
                <div className="text-[#64748B]">Mode Hibernate</div>
                <div className="mt-1 font-semibold text-[#0F1F3D]">
                  {diagnostics.hibernateSupported ? 'Aktif' : 'Belum terdeteksi / Mode Browser'}
                </div>
              </div>
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-[12.5px]">
                <div className="text-[#991B1B]">Wake dari Shutdown Total (S5)</div>
                <div className="mt-1 font-semibold text-[#991B1B]">
                  Belum didukung via Task Scheduler
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[12.5px] text-[#334155]">
              <div className="font-semibold text-[#0F1F3D]">Ringkasan Diagnostik RTC & BIOS</div>
              <p className="mt-1 leading-relaxed">{diagnostics.biosNote}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {diagnostics.summary.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              {[
                diagnostics.powerStates,
                diagnostics.wakeTimers,
                diagnostics.wakeArmedDevices,
                diagnostics.lastWake,
              ].map((item) => (
                <div
                  key={item.command}
                  className="rounded-lg border border-[#E2E8F0] bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <code className="font-mono font-semibold text-[#0F1F3D]">
                      {item.command}
                    </code>
                    <span
                      className={`font-semibold ${
                        item.ok ? 'text-[#15803D]' : 'text-[#64748B]'
                      }`}
                    >
                      {item.ok ? 'Terbaca' : 'Belum dijalankan'}
                    </span>
                  </div>
                  <pre className="mt-2 max-h-36 overflow-auto rounded bg-[#F8FAFC] p-2.5 font-mono text-[11px] leading-relaxed text-[#334155] whitespace-pre-wrap">
                    {item.stdout || '(tidak ada keluaran)'}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Tambah Jadwal Bangun */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-[15.5px] font-semibold text-[#0F1F3D]">
          Tambah Jadwal Bangun (Simulasi DEMO)
        </h2>

        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              htmlFor="wk-label"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Nama Jadwal
            </label>
            <input
              id="wk-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Contoh: Bangun Pagi Kerja"
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] placeholder:text-[#94A3B8] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="wk-time"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Waktu Bangun
            </label>
            <input
              id="wk-time"
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-[13.5px] text-[#0F1F3D] tabular-nums focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="wk-freq"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Pengulangan
            </label>
            <select
              id="wk-freq"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as ScheduleFrequency)}
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            >
              <option value="weekdays">Hari kerja (Sen–Jum)</option>
              <option value="daily">Setiap hari</option>
              <option value="weekends">Akhir pekan (Sab–Min)</option>
              <option value="once">Sekali saja</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="wk-mode"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Mode Bangun
            </label>
            <select
              id="wk-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as WakeMode)}
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            >
              <option value="sleep_resume">Dari Sleep (Direkomendasikan)</option>
              <option value="hibernate_resume">Dari Hibernate (Bersyarat)</option>
              <option value="bios_rtc_info">Dari Shutdown (Info BIOS)</option>
            </select>
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="wk-note"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Catatan Tambahan
            </label>
            <input
              id="wk-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Pastikan adaptor charger terpasang semalaman"
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] placeholder:text-[#94A3B8] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            />
          </div>

          <div className="flex items-end md:col-span-3">
            <label className="flex h-10 cursor-pointer items-center gap-2.5 text-[13px] text-[#334155]">
              <input
                type="checkbox"
                checked={requireAcPower}
                onChange={(e) => setRequireAcPower(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#16A34A] focus:ring-[#16A34A]"
              />
              <span>Hanya saat charger terpasang</span>
            </label>
          </div>

          <div className="flex items-end justify-end md:col-span-3">
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#15803D] md:w-auto whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Simpan Jadwal Bangun
            </button>
          </div>
        </form>
      </section>

      {/* Tabel Jadwal Bangun */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <h2 className="text-[15.5px] font-semibold text-[#0F1F3D]">
            Daftar Jadwal Hidup ({schedules.length})
          </h2>
          <span className="text-[12px] text-[#64748B]">Wake Timer Windows 11 Pro</span>
        </div>

        {schedules.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13.5px] text-[#64748B]">
            Belum ada jadwal bangun. Tambahkan jadwal bangun dari mode Sleep di formulir atas.
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {schedules.map((item) => {
              const next = item.enabled
                ? computeNextOccurrenceForSchedule(item.time, item.frequency, now)
                : null;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="pt-1">
                      <ToggleSwitch
                        checked={item.enabled}
                        onChange={() => onToggle(item.id)}
                        label={`Aktifkan ${item.label}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-[#0F1F3D]">{item.label}</span>
                        <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                        <span className="font-mono text-[13.5px] font-semibold text-[#15803D] tabular-nums">
                          {item.time}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[12.5px] text-[#475569]">
                        {WAKE_MODE_LABELS[item.mode]} · {FREQUENCY_LABELS[item.frequency]}
                        {item.requireAcPower ? ' · Wajib AC' : ''}
                      </div>
                      <div className="mt-1 text-[12px] text-[#64748B]">{item.note}</div>
                      <code className="mt-1.5 block max-w-xl truncate font-mono text-[11px] text-[#64748B]">
                        {buildWakePowerCfgCommand(item)}
                      </code>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <div className="text-[11.5px] text-[#64748B]">Berikutnya</div>
                      <div className="text-[13px] font-semibold text-[#0F1F3D] tabular-nums">
                        {next ? formatOccurrenceLabel(next, now) : 'Nonaktif'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Hapus ${item.label}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
