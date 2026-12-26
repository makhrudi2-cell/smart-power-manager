import { Save } from 'lucide-react';
import { ToggleSwitch } from '../components/ToggleSwitch';
import type { DayKey, PowerActionType, WeeklyRule } from '../types/power';

interface WeeklySchedulePageProps {
  rules: WeeklyRule[];
  onUpdateRule: (day: DayKey, patch: Partial<WeeklyRule>) => void;
  onApplyTemplate: (template: 'workdays' | 'all-on' | 'all-off') => void;
  onSaveSnapshot: () => void;
}

export function WeeklySchedulePage({
  rules,
  onUpdateRule,
  onApplyTemplate,
  onSaveSnapshot,
}: WeeklySchedulePageProps) {
  const activeWakeDays = rules.filter((r) => r.wakeEnabled).length;
  const activeShutdownDays = rules.filter((r) => r.shutdownEnabled).length;

  return (
    <div className="space-y-6">
      {/* Header & Aksi Templat */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-[20px] font-bold tracking-tight text-[#0F1F3D]">
              Jadwal Mingguan
            </h1>
            <p className="mt-1 text-[13.5px] text-[#64748B]">
              Atur rutinitas bangun (dari Sleep) dan mati otomatis untuk setiap hari dalam seminggu. Saat ini {activeWakeDays} hari bangun dan {activeShutdownDays} hari mati aktif (DEMO).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onApplyTemplate('workdays')}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#0F1F3D] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              Templat Hari Kerja
            </button>
            <button
              type="button"
              onClick={() => onApplyTemplate('all-on')}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#0F1F3D] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              Aktifkan Semua
            </button>
            <button
              type="button"
              onClick={() => onApplyTemplate('all-off')}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#475569] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              Nonaktifkan Semua
            </button>
            <button
              type="button"
              onClick={onSaveSnapshot}
              className="inline-flex items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#15803D] whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              Simpan Jadwal
            </button>
          </div>
        </div>
      </section>

      {/* Tabel Matriks Mingguan */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-[13.5px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
              <tr>
                <th className="px-6 py-3.5">Hari</th>
                <th className="px-4 py-3.5">Jadwal Bangun (Sleep)</th>
                <th className="px-4 py-3.5">Jam Bangun</th>
                <th className="px-4 py-3.5">Jadwal Mati</th>
                <th className="px-4 py-3.5">Jam Mati</th>
                <th className="px-6 py-3.5">Aksi Mati</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {rules.map((rule) => (
                <tr key={rule.day} className="transition-colors hover:bg-[#F8FAFC]">
                  <td className="px-6 py-4 font-semibold text-[#0F1F3D]">
                    {rule.label}
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2.5">
                      <ToggleSwitch
                        checked={rule.wakeEnabled}
                        onChange={() =>
                          onUpdateRule(rule.day, { wakeEnabled: !rule.wakeEnabled })
                        }
                        label={`Aktifkan bangun hari ${rule.label}`}
                      />
                      <span
                        className={`text-[12px] font-medium ${
                          rule.wakeEnabled ? 'text-[#15803D]' : 'text-[#64748B]'
                        }`}
                      >
                        {rule.wakeEnabled ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-4">
                    <input
                      type="time"
                      value={rule.wakeTime}
                      disabled={!rule.wakeEnabled}
                      onChange={(e) =>
                        onUpdateRule(rule.day, { wakeTime: e.target.value })
                      }
                      aria-label={`Jam bangun hari ${rule.label}`}
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 font-mono text-[13px] text-[#0F1F3D] tabular-nums disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]"
                    />
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2.5">
                      <ToggleSwitch
                        checked={rule.shutdownEnabled}
                        onChange={() =>
                          onUpdateRule(rule.day, {
                            shutdownEnabled: !rule.shutdownEnabled,
                          })
                        }
                        label={`Aktifkan mati hari ${rule.label}`}
                      />
                      <span
                        className={`text-[12px] font-medium ${
                          rule.shutdownEnabled ? 'text-[#15803D]' : 'text-[#64748B]'
                        }`}
                      >
                        {rule.shutdownEnabled ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-4">
                    <input
                      type="time"
                      value={rule.shutdownTime}
                      disabled={!rule.shutdownEnabled}
                      onChange={(e) =>
                        onUpdateRule(rule.day, { shutdownTime: e.target.value })
                      }
                      aria-label={`Jam mati hari ${rule.label}`}
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 font-mono text-[13px] text-[#0F1F3D] tabular-nums disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]"
                    />
                  </td>

                  <td className="px-6 py-4">
                    <select
                      value={rule.shutdownAction}
                      disabled={!rule.shutdownEnabled}
                      onChange={(e) =>
                        onUpdateRule(rule.day, {
                          shutdownAction: e.target.value as PowerActionType,
                        })
                      }
                      aria-label={`Aksi mati hari ${rule.label}`}
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[13px] text-[#0F1F3D] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]"
                    >
                      <option value="shutdown">Shutdown</option>
                      <option value="sleep">Sleep</option>
                      <option value="hibernate">Hibernate</option>
                      <option value="restart">Restart</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-[12.5px] text-[#64748B]">
        Tips untuk Lenovo V14-IIL (RAM 4 GB): Gunakan mode <strong>Hibernate</strong> di malam hari jika ingin membuka ulang dokumen tanpa menyalakan browser dari awal, atau <strong>Shutdown</strong> penuh minimal seminggu sekali agar memori Windows 11 Pro tetap segar.
      </p>
    </div>
  );
}
