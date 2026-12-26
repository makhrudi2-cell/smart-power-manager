import { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import type { ActivityCategory, ActivityLog, ActivityStatus } from '../types/power';
import { formatShortDateTime } from '../utils/time';

interface ActivityHistoryPageProps {
  logs: ActivityLog[];
  onClearLogs: () => void;
}

const CATEGORY_LABELS: Record<ActivityCategory | 'semua', string> = {
  semua: 'Semua',
  timer: 'Timer',
  'jadwal-mati': 'Jadwal Mati',
  'jadwal-hidup': 'Jadwal Hidup',
  mingguan: 'Mingguan',
  'aksi-cepat': 'Aksi Cepat',
  sistem: 'Sistem',
  pengaturan: 'Pengaturan',
};

const STATUS_STYLE: Record<ActivityStatus, string> = {
  aktif: 'text-[#15803D]',
  simulasi: 'text-[#0F1F3D]',
  info: 'text-[#475569]',
  peringatan: 'text-[#B45309]',
  dibatalkan: 'text-[#B91C1C]',
};

export function ActivityHistoryPage({ logs, onClearLogs }: ActivityHistoryPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ActivityCategory | 'semua'>('semua');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (category !== 'semua' && log.category !== category) return false;
      if (!q) return true;
      return (
        log.title.toLowerCase().includes(q) ||
        log.detail.toLowerCase().includes(q) ||
        (log.commandPreview ?? '').toLowerCase().includes(q)
      );
    });
  }, [logs, query, category]);

  const handleExportCsv = () => {
    const headers = ['Waktu', 'Kategori', 'Status', 'Judul', 'Detail', 'Perintah CLI'];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = filtered.map((l) => [
      formatShortDateTime(l.timestamp),
      CATEGORY_LABELS[l.category],
      l.status,
      l.title,
      l.detail,
      l.commandPreview ?? '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => escapeCell(String(c))).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-power-manager-riwayat-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-[20px] font-bold tracking-tight text-[#0F1F3D]">
              Riwayat Aktivitas
            </h1>
            <p className="mt-1 text-[13.5px] text-[#64748B]">
              Catatan seluruh simulasi daya, perubahan jadwal, dan pembatalan (Mode DEMO · {logs.length} entri).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#0F1F3D] hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Unduh CSV
            </button>
            <button
              type="button"
              onClick={onClearLogs}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-[12.5px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50 whitespace-nowrap"
            >
              <Trash2 className="h-4 w-4" />
              Bersihkan Riwayat
            </button>
          </div>
        </div>

        {/* Pencarian & Filter */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari aktivitas atau perintah..."
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 text-[13.5px] text-[#0F1F3D] placeholder:text-[#94A3B8] focus:border-[#0F1F3D] focus:outline-none focus:ring-2 focus:ring-[#0F1F3D]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
            {(
              ['semua', 'timer', 'jadwal-mati', 'jadwal-hidup', 'mingguan', 'aksi-cepat'] as const
            ).map((key) => {
              const active = category === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#0F1F3D] shadow-sm'
                      : 'text-[#475569] hover:text-[#0F1F3D]'
                  }`}
                >
                  {CATEGORY_LABELS[key]}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tabel Log */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13.5px] text-[#64748B]">
            Tidak ada aktivitas yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-[13px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
                <tr>
                  <th className="px-6 py-3">Waktu</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Aktivitas & Detail</th>
                  <th className="px-6 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-6 py-3.5 align-top font-mono text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                      {formatShortDateTime(log.timestamp)}
                    </td>
                    <td className="px-4 py-3.5 align-top text-[12.5px] font-medium text-[#475569] whitespace-nowrap">
                      {CATEGORY_LABELS[log.category]}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-[#0F1F3D]">{log.title}</div>
                      <div className="mt-0.5 text-[12.5px] text-[#475569]">{log.detail}</div>
                      {log.commandPreview && (
                        <code className="mt-1 block max-w-2xl truncate font-mono text-[11px] text-[#64748B]">
                          {log.commandPreview}
                        </code>
                      )}
                    </td>
                    <td className="px-6 py-3.5 align-top text-right">
                      <span
                        className={`text-[12px] font-semibold capitalize ${STATUS_STYLE[log.status]}`}
                      >
                        {log.status}
                      </span>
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
