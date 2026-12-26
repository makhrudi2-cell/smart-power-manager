import { Menu, XCircle } from 'lucide-react';
import type { ActiveTimer, NavPageId } from '../types/power';
import { formatCountdown } from '../utils/time';
import { NAV_ITEMS } from './Sidebar';

interface HeaderProps {
  activePage: NavPageId;
  onOpenMobileMenu: () => void;
  activeTimer: ActiveTimer | null;
  onCancelTimer: () => void;
  isElectron: boolean;
}

export function Header({
  activePage,
  onOpenMobileMenu,
  activeTimer,
  onCancelTimer,
  isElectron,
}: HeaderProps) {
  const current = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 sm:px-6 lg:px-8">
      {/* Kiri: Tombol Menu Mobile & Judul Halaman */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#0F1F3D] hover:bg-[#F2F5FA] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[12px] text-[#5B6B82]">
            <span className="hidden sm:inline whitespace-nowrap">SMART POWER MANAGER</span>
            <span className="hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="truncate font-semibold text-[#0F1F3D]">{current.label}</span>
          </div>
          <p className="hidden truncate text-[12px] text-[#64748B] sm:block">
            {current.description}
          </p>
        </div>
      </div>

      {/* Kanan: Penanda Mode Demo & Pembatalan Timer Aktif */}
      <div className="flex shrink-0 items-center gap-4">
        <span className="text-[12px] font-semibold text-[#15803D] whitespace-nowrap">
          {isElectron ? 'Terhubung Electron' : 'DEMO · Simulasi'}
        </span>

        {activeTimer && (
          <button
            type="button"
            onClick={onCancelTimer}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[12px] font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]"
          >
            <XCircle className="h-4 w-4 shrink-0" />
            <span className="font-mono tabular-nums">
              {formatCountdown(activeTimer.remainingSeconds)}
            </span>
            <span className="hidden sm:inline">Batalkan</span>
          </button>
        )}
      </div>
    </header>
  );
}
