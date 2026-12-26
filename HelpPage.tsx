import { LENOVO_V14_SPECS } from '../config/laptop';

const BUILD_COMMANDS = `# Di Windows 11 (Lenovo V14-IIL) setelah mengunduh source code:
npm install
npm install --save-dev electron electron-builder

# Jalankan build web + Electron (main.cjs & preload.cjs):
npm run electron:build

# Buat installer Windows NSIS .exe x64 di folder release/:
npm run dist:win`;

const TEST_CHECKLIST = [
  ['1. Shutdown sungguhan', 'Klik Shutdown Sekarang → konfirmasi → pastikan Windows menampilkan hitung mundur 30 detik (tanpa /f).'],
  ['2. Restart sungguhan', 'Klik Restart Sekarang → konfirmasi → pastikan laptop restart bersih.'],
  ['3. Sleep', 'Klik Sleep Sekarang → pastikan laptop masuk ke mode hemat daya (bukan Shutdown/Hibernate).'],
  ['4. Hibernate', 'Klik Hibernate Sekarang → pastikan aktif via powercfg /hibernate on bila sebelumnya gagal.'],
  ['5. Timer persisten', 'Mulai timer 5 menit → tutup jendela ke System Tray (atau restart) → pastikan tugas SPM_ActiveTimer tetap ada.'],
  ['6. Cancel shutdown', 'Saat shutdown/timer aktif → klik Batalkan → pastikan shutdown /a dan tugas Windows terhapus.'],
  ['7. Jadwal harian', 'Tambah jadwal harian → klik Periksa Tugas Windows → pastikan tidak ada tugas duplikat.'],
  ['8. Jadwal mingguan', 'Atur beberapa hari → klik Simpan Jadwal → cek \\SmartPowerManager\\ di Task Scheduler.'],
  ['9. Wake Timer', 'Jalankan Diagnostik Wake (powercfg /a, /waketimers, /devicequery wake_armed, /lastwake) lalu uji dari Sleep dengan charger terpasang.'],
  ['10. Auto-start Windows', 'Aktifkan toggle Jalankan otomatis saat Windows dimulai → restart → pastikan ikon tampil di System Tray.'],
];

export function HelpPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h1 className="text-[20px] font-bold tracking-tight text-[#0F1F3D]">
          Bantuan, Build Installer & Pengujian Hardware
        </h1>
        <p className="mt-1.5 max-w-3xl text-[13.5px] leading-relaxed text-[#475569]">
          Panduan lengkap untuk mengemas aplikasi menjadi installer Windows 11 NSIS (<code>.exe</code>), arsitektur keamanan Electron, serta checklist pengujian nyata pada <strong>{LENOVO_V14_SPECS.model}</strong> ({LENOVO_V14_SPECS.machineType}, BIOS {LENOVO_V14_SPECS.biosVersion}).
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <h2 className="text-[16px] font-semibold text-[#0F1F3D]">
            1. Build Installer Windows 11 (.exe)
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#475569]">
            Struktur Electron (<code className="font-mono text-[12px]">electron/main.ts</code>, <code className="font-mono text-[12px]">electron/preload.ts</code>, dan layanan Windows di <code className="font-mono text-[12px]">electron/services/</code>) serta <code className="font-mono text-[12px]">electron-builder.yml</code> sudah siap. Jalankan perintah ini pada Windows 11 untuk menghasilkan file installer NSIS:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0F1F3D] p-4 font-mono text-[11.5px] leading-relaxed text-[#E2E8F0]">
            {BUILD_COMMANDS}
          </pre>
          <p className="mt-3 text-[12px] text-[#64748B]">
            Catatan jujur: Di lingkungan preview web Linux, perintah Windows dan installer <code>.exe</code> tidak dapat dieksekusi langsung. Bangun dan uji di perangkat Windows 11 asli Anda.
          </p>
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <h2 className="text-[16px] font-semibold text-[#0F1F3D]">
            2. Pengamanan & Batasan Hardware
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[13px] leading-relaxed text-[#475569]">
            <li>
              <strong>Isolasi Ketat:</strong> Electron berjalan dengan <code className="font-mono text-[12px]">contextIsolation: true</code>, <code className="font-mono text-[12px]">nodeIntegration: false</code>, dan <code className="font-mono text-[12px]">sandbox: true</code>.
            </li>
            <li>
              <strong>Tanpa Injeksi Shell:</strong> Seluruh perintah Windows memakai <code className="font-mono text-[12px]">execFile</code> dengan <code className="font-mono text-[12px]">shell: false</code> dan allowlist executable (<code className="font-mono text-[12px]">shutdown.exe</code>, <code className="font-mono text-[12px]">schtasks.exe</code>, <code className="font-mono text-[12px]">powercfg.exe</code>, <code className="font-mono text-[12px]">powershell.exe</code>).
            </li>
            <li>
              <strong>Perlindungan Dokumen:</strong> Flag <code className="font-mono text-[12px]">/f</code> nonaktif secara default, dan aplikasi tidak pernah menyimpan password Windows maupun mengubah pengaturan BIOS otomatis.
            </li>
            <li>
              <strong>Batas Wake Timer S5:</strong> Pada Lenovo V14-IIL (BIOS {LENOVO_V14_SPECS.biosVersion}), Task Scheduler <code className="font-mono text-[12px]">WakeToRun</code> hanya dapat membangunkan dari mode Sleep/Hibernate (bila didukung Windows), <strong>bukan</strong> dari Shutdown total.
            </li>
          </ul>
        </section>
      </div>

      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-6 py-4">
          <h2 className="text-[16px] font-semibold text-[#0F1F3D]">
            3. Checklist Pengujian 10 Poin (Lenovo V14-IIL · Windows 11 Pro)
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#64748B]">
            Seluruh pengujian fisik di bawah wajib diverifikasi langsung pada laptop Windows 11 Anda setelah build installer selesai. Status saat ini: <strong>Belum diuji di perangkat fisik</strong>.
          </p>
        </div>

        <div className="divide-y divide-[#F1F5F9]">
          {TEST_CHECKLIST.map(([title, step]) => (
            <div
              key={title}
              className="flex flex-col gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <div>
                <div className="text-[13.5px] font-semibold text-[#0F1F3D]">{title}</div>
                <div className="text-[12.5px] text-[#475569]">{step}</div>
              </div>
              <span className="shrink-0 text-[12px] font-medium text-[#B45309] whitespace-nowrap">
                Menunggu uji Windows
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
