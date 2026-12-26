import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastNotice as ToastData } from '../hooks/usePowerManager';

interface ToastNoticeProps {
  toast: ToastData | null;
  onDismiss: () => void;
}

export function ToastNotice({ toast, onDismiss }: ToastNoticeProps) {
  if (!toast) return null;

  const toneMap = {
    success: {
      icon: CheckCircle2,
      iconColor: 'text-[#16A34A]',
      border: 'border-[#BBF7D0]',
    },
    warning: {
      icon: AlertCircle,
      iconColor: 'text-[#D97706]',
      border: 'border-[#FDE68A]',
    },
    danger: {
      icon: AlertCircle,
      iconColor: 'text-[#DC2626]',
      border: 'border-[#FECACA]',
    },
    info: {
      icon: Info,
      iconColor: 'text-[#0F1F3D]',
      border: 'border-[#CBD5E1]',
    },
  }[toast.tone];

  const Icon = toneMap.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-md"
    >
      <div
        className={`rounded-xl border ${toneMap.border} bg-white p-4 shadow-lg`}
      >
        <div className="flex items-start gap-3">
          <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${toneMap.iconColor}`} />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold text-[#0F1F3D]">
              {toast.title}
            </div>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#475569]">
              {toast.message}
            </p>
            {toast.commandPreview && (
              <code className="mt-2 block truncate rounded bg-[#F8FAFC] px-2 py-1 font-mono text-[11px] text-[#334155] border border-[#E2E8F0]">
                {toast.commandPreview}
              </code>
            )}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup notifikasi"
            className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F1F3D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
