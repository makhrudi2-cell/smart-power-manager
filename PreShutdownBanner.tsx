import { BellRing, Clock, XCircle } from 'lucide-react';
import { POWER_ACTION_META } from '../config/laptop';
import type { PowerActionType } from '../types/power';
import { formatCountdown } from '../utils/time';

interface PreShutdownBannerProps {
  warning: {
    action: PowerActionType;
    remainingSeconds: number;
    label: string;
  } | null;
  onCancelTimer: () => void;
  onSnooze: () => void;
  onDismiss: () => void;
  hasActiveTimer: boolean;
}

export function PreShutdownBanner({
  warning,
  onCancelTimer,
  onSnooze,
  onDismiss,
  hasActiveTimer,
}: PreShutdownBannerProps) {
  if (!warning) return null;

  const actionMeta = POWER_ACTION_META[warning.action];

  return (
    <div
      role="alert"
      className="border-b border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
          <div className="text-[13.5px] text-[#78350F]">
            <span className="font-semibold">
              Peringatan sebelum {actionMeta.label} (DEMO):
            </span>{' '}
            <span>{warning.label} akan berjalan dalam </span>
            <span className="font-mono font-semibold text-[#92400E] tabular-nums">
              {formatCountdown(warning.remainingSeconds)}
            </span>
            <span>. Pastikan dokumen pekerjaan Anda sudah disimpan.</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {hasActiveTimer && (
            <>
              <button
                type="button"
                onClick={onSnooze}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D97706]/40 bg-white px-3 py-1.5 text-[12px] font-semibold text-[#92400E] hover:bg-[#FEF3C7] whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5" />
                Tunda 5 Menit
              </button>
              <button
                type="button"
                onClick={onCancelTimer}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#991B1B] whitespace-nowrap"
              >
                <XCircle className="h-3.5 w-3.5" />
                Batalkan
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg px-3 py-1.5 text-[12px] font-medium text-[#78350F] hover:bg-[#FDE68A]/50 whitespace-nowrap"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
