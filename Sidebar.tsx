import {
  CalendarDays,
  Clock,
  HelpCircle,
  History,
  Laptop,
  LayoutDashboard,
  Power,
  Sunrise,
  Timer,
  X,
} from 'lucide-react';
import type { NavPageId } from '../types/power';

export interface NavItem {
  id: NavPageId;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Ringkasan daya, jam & aksi cepat',
    icon: LayoutDashboard,
  },
  {
    id: 'shutdown-schedule',
    label: 'Jadwal Mati',
    description: 'Shutdown, restart, sleep & hibernate',
    icon: Clock,
  },
  {
    id: 'wake-schedule',
    label: 'Jadwal Hidup',
    description: 'Wake Timer dari Sleep bersyarat',
    icon: Sunrise,
  },
  {
    id: 'timer',
    label: 'Timer',
    description: 'Hitung mundur 5 hingga 120 menit',
    icon: Timer,
  },
  {
    id: 'weekly-schedule',
    label: 'Jadwal Mingguan',
    description: 'Rutinitas harian Senin sampai Minggu',
    icon: CalendarDays,
  },
  {
    id: 'laptop-settings',
    label: 'Pengaturan Laptop',
    description: 'Spesifikasi Lenovo V14-IIL & opsi',
    icon: Laptop,
  },
  {
    id: 'activity-history',
    label: 'Riwayat Aktivitas',
    description: 'Catatan log simulasi dan ekspor',
    icon: History,
  },
  {
    id: 'help',
    label: 'Bantuan',
    description: 'Panduan Electron & Wake Timer',
    icon: HelpCircle,
  },
];

interface SidebarProps {
  activePage: NavPageId;
  onSelectPage: (page: NavPageId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  hasActiveTimer: boolean;
}

export function Sidebar({
  activePage,
  onSelectPage,
  mobileOpen,
  onCloseMobile,
  hasActiveTimer,
}: SidebarProps) {
  const handleSelect = (id: NavPageId) => {
    onSelectPage(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#0F1F3D] text-white">
      {/* Identitas Aplikasi */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] rounded-md"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#16A34A] text-white">
            <Power className="h-5 w-5" strokeWidth={2.25} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-bold tracking-tight text-white">
              SMART POWER
            </span>
            <span className="block truncate text-[11px] font-medium text-[#9FB3CE]">
              Manager · Lenovo V14-IIL
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup navigasi"
          className="rounded-md p-1.5 text-[#9FB3CE] hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Daftar Menu Utama */}
      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                    isActive
                      ? 'bg-[#172C54] text-white'
                      : 'text-[#C4D3E8] hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#22C55E]' : 'text-[#8EA4C4] group-hover:text-white'
                      }`}
                      strokeWidth={2}
                    />
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.id === 'timer' && hasActiveTimer && (
                    <span className="font-mono text-[11px] font-medium text-[#4ADE80] tabular-nums">
                      Aktif
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Ringkasan Perangkat Bawah */}
      <div className="border-t border-white/10 px-5 py-4 text-[12px] leading-relaxed text-[#9FB3CE]">
        <div className="font-semibold text-white">Lenovo V14-IIL</div>
        <div className="mt-0.5 tabular-nums">Type 82C4 · BIOS DKCN49WW</div>
        <div className="mt-0.5">Windows 11 Pro · RAM 4 GB</div>
        <div className="mt-2 pt-2 border-t border-white/10 text-[11.5px] text-[#8EA4C4]">
          Mode DEMO (Browser) · Siap Electron
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Sidebar Desktop Tetap */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[260px] lg:flex-col">
        {navContent}
      </aside>

      {/* Drawer Sidebar Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#0A152B]/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-[272px] max-w-[85vw] flex-col shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
