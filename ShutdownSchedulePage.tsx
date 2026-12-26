import { useState, type FormEvent } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { FREQUENCY_LABELS, POWER_ACTION_META } from '../config/laptop';
import { buildSchtasksCommand } from '../services/powerBridge';
import type {
  PowerActionType,
  RegisteredWindowsTask,
  ScheduleFrequency,
  ShutdownSchedule,
} from '../types/power';
import {
  computeNextOccurrenceForSchedule,
  formatOccurrenceLabel,
  formatShortDateTime,
} from '../utils/time';

interface ShutdownSchedulePageProps {
  now: Date;
  schedules: ShutdownSchedule[];
  registeredTasks: RegisteredWindowsTask[];
  isLoadingTasks: boolean;
  isElectron: boolean;
  onRefreshTasks: () => void;
  onAdd: (payload: Omit<ShutdownSchedule, 'id' | 'createdAt'>) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ShutdownSchedulePage({
  now,
  schedules,
  registeredTasks,
  isLoadingTasks,
  isElectron,
  onRefreshTasks,
  onAdd,
  onToggle,
  onDelete,
}: ShutdownSchedulePageProps) {
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('22:00');
  const [action, setAction] = useState<PowerActionType>('shutdown');
  const [frequency, setFrequency] = useState<ScheduleFrequency>('daily');
  const [targetDate, setTargetDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [notifyBeforeMin, setNotifyBeforeMin] = useState(5);
  const [forceClose, setForceClose] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanLabel =
      label.trim() || `${POWER_ACTION_META[action].label} ${FREQUENCY_LABELS[frequency]}`;
    onAdd({
      label: cleanLabel,
      time,
      action,
      frequency,
      targetDate: frequency === 'once' ? targetDate : undefined,
      enabled: true,
      notifyBeforeMin,
      forceClose,
    });
    setLabel('');
  };

  return (
    <div className="space-y-6">
      {/* Formulir Tambah Jadwal */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="mb-5">
          <h1 className="text-[20px] font-bold tracking-tight text-[#0F1F3D]">
            Jadwal Mati Otomatis
          </h1>
          <p className="mt-1 text-[13.5px] text-[#64748B]">
            Atur jadwal harian atau sekali jalan untuk Shutdown, Restart, Sleep, dan Hibernate. Semua aturan berjalan dalam mode DEMO sampai dihubungkan ke Electron.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              htmlFor="sd-label"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Nama Jadwal
            </label>
            <input
              id="sd-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Contoh: Matikan laptop malam"
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] placeholder:text-[#94A3B8] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="sd-time"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Waktu
            </label>
            <input
              id="sd-time"
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-[13.5px] text-[#0F1F3D] tabular-nums focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="sd-action"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Jenis Aksi
            </label>
            <select
              id="sd-action"
              value={action}
              onChange={(e) => setAction(e.target.value as PowerActionType)}
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            >
              <option value="shutdown">Shutdown (Matikan Penuh)</option>
              <option value="restart">Restart (Muat Ulang)</option>
              <option value="sleep">Sleep (Mode Tidur)</option>
              <option value="hibernate">Hibernate (Hibernasi)</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="sd-freq"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Pengulangan
            </label>
            <select
              id="sd-freq"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as ScheduleFrequency)}
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            >
              <option value="daily">Setiap hari</option>
              <option value="weekdays">Hari kerja (Sen–Jum)</option>
              <option value="weekends">Akhir pekan (Sab–Min)</option>
              <option value="once">Sekali saja</option>
            </select>
          </div>

          {frequency === 'once' && (
            <div className="md:col-span-3">
              <label
                htmlFor="sd-date"
                className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
              >
                Tanggal Target
              </label>
              <input
                id="sd-date"
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-[13.5px] text-[#0F1F3D] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
              />
            </div>
          )}

          <div className="md:col-span-3">
            <label
              htmlFor="sd-notify"
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0F1F3D]"
            >
              Notifikasi Sebelum Aksi
            </label>
            <select
              id="sd-notify"
              value={notifyBeforeMin}
              onChange={(e) => setNotifyBeforeMin(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13.5px] text-[#0F1F3D] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            >
              <option value={1}>1 menit sebelumnya</option>
              <option value={2}>2 menit sebelumnya</option>
              <option value={3}>3 menit sebelumnya</option>
              <option value={5}>5 menit sebelumnya</option>
              <option value={10}>10 menit sebelumnya</option>
            </select>
          </div>

          <div className="flex items-end md:col-span-3">
            <label className="flex h-10 cursor-pointer items-center gap-2.5 text-[13px] text-[#334155]">
              <input
                type="checkbox"
                checked={forceClose}
                onChange={(e) => setForceClose(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#16A34A] focus:ring-[#16A34A]"
              />
              <span>Tutup paksa aplikasi (/f)</span>
            </label>
          </div>

          <div className="flex items-end justify-end md:col-span-3">
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#15803D] md:w-auto whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Simpan Jadwal
            </button>
          </div>
        </form>
      </section>

      {/* Daftar Jadwal Mati */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <h2 className="text-[15.5px] font-semibold text-[#0F1F3D]">
            Daftar Jadwal Tersimpan ({schedules.length})
          </h2>
          <span className="text-[12px] text-[#64748B]">Mode DEMO · Tersimpan lokal</span>
        </div>

        {schedules.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13.5px] text-[#64748B]">
            Belum ada jadwal mati. Tambahkan jadwal pertama Anda melalui formulir di atas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13.5px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
                <tr>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-4 py-3">Nama & Pratinjau CLI</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Pelaksanaan Berikutnya</th>
                  <th className="px-6 py-3 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {schedules.map((item) => {
                  const next = item.enabled
                    ? computeNextOccurrenceForSchedule(
                        item.time,
                        item.frequency,
                        now,
                        item.targetDate
                      )
                    : null;
                  const meta = POWER_ACTION_META[item.action];

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          <ToggleSwitch
                            checked={item.enabled}
                            onChange={() => onToggle(item.id)}
                            label={`Aktifkan ${item.label}`}
                          />
                          <span
                            className={`text-[12px] font-medium ${
                              item.enabled ? 'text-[#15803D]' : 'text-[#64748B]'
                            }`}
                          >
                            {item.enabled ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-semibold text-[#0F1F3D]">{item.label}</div>
                        <div className="mt-0.5 text-[12px] text-[#64748B]">
                          {FREQUENCY_LABELS[item.frequency]} · Notifikasi {item.notifyBeforeMin} mnt sebelum
                          {item.forceClose ? ' · Paksa tutup' : ''}
                        </div>
                        <code className="mt-1 block max-w-[360px] truncate font-mono text-[11px] text-[#64748B]">
                          {buildSchtasksCommand(item)}
                        </code>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`font-semibold ${meta.accentText}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-mono text-[14px] font-semibold text-[#0F1F3D] tabular-nums">
                        {item.time}
                      </td>
                      <td className="px-4 py-4 text-[13px] text-[#475569] tabular-nums">
                        {next ? formatOccurrenceLabel(next, now) : 'Tidak terjadwal'}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          aria-label={`Hapus ${item.label}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Pemeriksaan Tugas Terdaftar Windows Task Scheduler */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[#0F1F3D]">
              Tugas Terdaftar di Windows Task Scheduler
            </h2>
            <p className="text-[12.5px] text-[#64748B]">
              Folder <code className="font-mono text-[12px]">\SmartPowerManager\</code> — jadwal tetap aktif meski aplikasi ditutup dan otomatis mencegah tugas ganda.
            </p>
          </div>
          <button
            type="button"
            disabled={isLoadingTasks}
            onClick={onRefreshTasks}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#0F1F3D] hover:bg-[#F8FAFC] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${isLoadingTasks ? 'animate-spin' : ''}`} />
            {isLoadingTasks ? 'Memeriksa...' : 'Periksa Tugas Windows'}
          </button>
        </div>

        {registeredTasks.length === 0 ? (
          <div className="px-6 py-6 text-[13px] text-[#64748B]">
            {isElectron
              ? 'Belum ada tugas Windows terdaftar saat ini atau klik "Periksa Tugas Windows" untuk memuat ulang.'
              : 'Pembacaan tugas aktif Windows Task Scheduler hanya berjalan ketika aplikasi dibuka sebagai Electron di Windows 11.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
                <tr>
                  <th className="px-6 py-2.5">Nama Tugas</th>
                  <th className="px-4 py-2.5">Kategori</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-6 py-2.5">Jadwal Berikutnya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {registeredTasks.map((task) => (
                  <tr key={task.taskName}>
                    <td className="px-6 py-3 font-mono text-[12px] font-semibold text-[#0F1F3D]">
                      {task.taskName}
                    </td>
                    <td className="px-4 py-3 capitalize text-[#475569]">{task.category}</td>
                    <td className="px-4 py-3 font-medium text-[#15803D]">{task.status}</td>
                    <td className="px-6 py-3 font-mono text-[12px] text-[#475569] tabular-nums">
                      {task.nextRunTime ? formatShortDateTime(task.nextRunTime) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
