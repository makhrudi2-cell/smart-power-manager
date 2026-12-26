import { useRef } from 'react';
import { Download, RefreshCw, Upload } from 'lucide-react';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { LENOVO_V14_SPECS } from '../config/laptop';
import type { PowerActionType, PowerSettings } from '../types/power';

interface LaptopSettingsPageProps {
  settings: PowerSettings;
  isElectron: boolean;
  loginItemEnabled: boolean;
  onUpdateSettings: (patch: Partial<PowerSettings>) => void;
  onToggleLoginItem: () => void;
  onExportBackup: () => void;
  onImportBackup: (file?: File) => void;
  onRequestBrowserNotification: () => void;
  onResetDemo: () => void;
}

export function LaptopSettingsPage({
  settings,
  isElectron,
  loginItemEnabled,
  onUpdateSettings,
  onToggleLoginItem,
  onExportBackup,
  onImportBackup,
  onRequestBrowserNotification,
  onResetDemo,
}: LaptopSettingsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const specRows = [
    ['Model Perangkat', LENOVO_V14_SPECS.model],
    ['Machine Type', LENOVO_V14_SPECS.machineType],
    ['Versi BIOS', LENOVO_V14_SPECS.biosVersion],
    ['Prosesor', LENOVO_V14_SPECS.processor],
    ['Memori (RAM)', LENOVO_V14_SPECS.ram],
    ['Sistem Operasi', LENOVO_V14_SPECS.os],
    ['Arsitektur', LENOVO_V14_SPECS.architecture],
    ['Status Wake Timer', LENOVO_V14_SPECS.wakeTimerStatus],
    [
      'Runtime Saat Ini',
      isElectron ? 'Electron Desktop Bridge' : 'Browser Web (Mode DEMO)',
    ],
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Profil Spesifikasi Perangkat */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <h1 className="text-[20px] font-bold tracking-tight text-[#0F1F3D]">
            Pengaturan Laptop
          </h1>
          <p className="mt-1 text-[13.5px] text-[#64748B]">
            Profil spesifikasi target Lenovo V14-IIL dan preferensi perilaku aplikasi.
          </p>

          <dl className="mt-6 divide-y divide-[#F1F5F9] text-[13px]">
            {specRows.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:justify-between sm:gap-4">
                <dt className="text-[#64748B] shrink-0">{label}</dt>
                <dd className="font-semibold text-[#0F1F3D] sm:text-right">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 border-t border-[#E2E8F0] pt-5">
            <h3 className="text-[13.5px] font-semibold text-[#0F1F3D]">
              Optimasi Ringan RAM 4 GB
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#475569]">
              Antarmuka ini dibangun tanpa library grafik berat, animasi berlebihan, atau polling jaringan. Saat dikemas ke Electron nanti, disarankan menggunakan satu jendela tersembunyi di System Tray agar penggunaan memori tetap efisien.
            </p>
          </div>
        </section>

        {/* Preferensi Aplikasi */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <h2 className="text-[16px] font-semibold text-[#0F1F3D]">
            Preferensi Notifikasi & Keamanan
          </h2>
          <p className="mt-1 text-[13px] text-[#64748B]">
            Pengaturan ini tersimpan otomatis di perangkat ini (localStorage) dan siap dipetakan ke konfigurasi Electron.
          </p>

          <div className="mt-6 divide-y divide-[#F1F5F9]">
            <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
                  Peringatan sebelum shutdown
                </div>
                <div className="text-[12.5px] text-[#64748B]">
                  Tampilkan banner notifikasi sebelum timer atau jadwal berakhir.
                </div>
              </div>
              <select
                value={settings.warningMinutesBefore}
                onChange={(e) =>
                  onUpdateSettings({ warningMinutesBefore: Number(e.target.value) })
                }
                aria-label="Waktu peringatan sebelum shutdown"
                className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] font-medium text-[#0F1F3D]"
              >
                <option value={1}>1 menit sebelum</option>
                <option value={2}>2 menit sebelum</option>
                <option value={3}>3 menit sebelum</option>
                <option value={5}>5 menit sebelum</option>
                <option value={10}>10 menit sebelum</option>
              </select>
            </div>

            <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
                  Aksi daya default
                </div>
                <div className="text-[12.5px] text-[#64748B]">
                  Pilihan awal untuk pengujian notifikasi dan simulasi cepat.
                </div>
              </div>
              <select
                value={settings.defaultQuickAction}
                onChange={(e) =>
                  onUpdateSettings({
                    defaultQuickAction: e.target.value as PowerActionType,
                  })
                }
                aria-label="Aksi daya default"
                className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] font-medium text-[#0F1F3D]"
              >
                <option value="shutdown">Shutdown</option>
                <option value="sleep">Sleep</option>
                <option value="hibernate">Hibernate</option>
                <option value="restart">Restart</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
                  Konfirmasi sebelum aksi daya
                </div>
                <div className="text-[12.5px] text-[#64748B]">
                  Mencegah klik tidak sengaja pada Shutdown, Restart, Sleep, atau Hibernate.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.confirmBeforeAction}
                onChange={() =>
                  onUpdateSettings({
                    confirmBeforeAction: !settings.confirmBeforeAction,
                  })
                }
                label="Aktifkan konfirmasi sebelum aksi daya"
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
                  Bunyi peringatan ringan
                </div>
                <div className="text-[12.5px] text-[#64748B]">
                  Memainkan nada pendek berbasis Web Audio API (tanpa file MP3 berat).
                </div>
              </div>
              <ToggleSwitch
                checked={settings.soundAlertEnabled}
                onChange={() =>
                  onUpdateSettings({
                    soundAlertEnabled: !settings.soundAlertEnabled,
                  })
                }
                label="Aktifkan bunyi peringatan"
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
                  Notifikasi desktop browser
                </div>
                <div className="text-[12.5px] text-[#64748B]">
                  Gunakan API Notifikasi bawaan browser jika diizinkan.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.browserNotificationEnabled}
                onChange={() => {
                  if (!settings.browserNotificationEnabled) {
                    onRequestBrowserNotification();
                  } else {
                    onUpdateSettings({ browserNotificationEnabled: false });
                  }
                }}
                label="Aktifkan notifikasi desktop browser"
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
                  Jalankan otomatis saat Windows dimulai
                </div>
                <div className="text-[12.5px] text-[#64748B]">
                  Membuka aplikasi di System Tray saat laptop dinyalakan (aktif di Electron Windows 11).
                </div>
              </div>
              <ToggleSwitch
                checked={loginItemEnabled}
                onChange={onToggleLoginItem}
                label="Aktifkan auto-start bersama Windows"
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
                  Tutup paksa aplikasi (/f) — Default Nonaktif
                </div>
                <div className="text-[12.5px] text-[#64748B]">
                  Biarkan nonaktif agar dokumen yang belum tersimpan tidak hilang. Mengaktifkan ini menambahkan flag <code className="font-mono text-[12px]">/f</code> pada perintah shutdown/restart.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.forceCloseApps}
                onChange={() =>
                  onUpdateSettings({ forceCloseApps: !settings.forceCloseApps })
                }
                label="Aktifkan flag tutup paksa aplikasi"
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
                  Syarat charger untuk Wake Timer
                </div>
                <div className="text-[12.5px] text-[#64748B]">
                  Direkomendasikan agar baterai Lenovo V14-IIL tidak habis saat mode Sleep.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.requireAcForWake}
                onChange={() =>
                  onUpdateSettings({ requireAcForWake: !settings.requireAcForWake })
                }
                label="Wajibkan charger untuk Wake Timer"
              />
            </div>
          </div>

          <div className="mt-6 border-t border-[#E2E8F0] pt-5">
            <h3 className="text-[14px] font-semibold text-[#0F1F3D]">
              Backup & Restore Pengaturan
            </h3>
            <p className="mt-1 text-[12.5px] text-[#64748B]">
              Simpan seluruh jadwal dan preferensi dalam file JSON lokal (tanpa password atau data sensitif).
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F1F3D] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#172C54] whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Backup Pengaturan (.json)
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isElectron) {
                    onImportBackup();
                  } else {
                    fileInputRef.current?.click();
                  }
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-semibold text-[#0F1F3D] hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                Restore dari Backup
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportBackup(file);
                  }
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-[#E2E8F0] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12.5px] text-[#64748B]">
              Ingin mengembalikan contoh jadwal awal?
            </p>
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-semibold text-[#0F1F3D] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              <RefreshCw className="h-4 w-4" />
              Reset Data Awal
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
