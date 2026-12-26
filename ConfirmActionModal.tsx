import { AlertTriangle, X } from 'lucide-react';

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  commandPreview?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmActionModal({
  open,
  title,
  description,
  commandPreview,
  confirmLabel,
  cancelLabel = 'Batal',
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  if (!open) return null;

  const confirmStyle =
    tone === 'danger'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
      : tone === 'warning'
        ? 'bg-[#B45309] hover:bg-[#92400E] text-white'
        : 'bg-[#0F1F3D] hover:bg-[#172C54] text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A152B]/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                tone === 'danger'
                  ? 'bg-[#FEF2F2] text-[#B91C1C]'
                  : tone === 'warning'
                    ? 'bg-[#FFFBEB] text-[#B45309]'
                    : 'bg-[#F2F5FA] text-[#0F1F3D]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="confirm-modal-title"
                className="text-[16px] font-semibold text-[#0F1F3D]"
              >
                {title}
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#475569]">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog"
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F1F3D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {commandPreview && (
          <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
            <div className="text-[11px] font-medium text-[#64748B]">
              Pratinjau perintah Windows (tidak dieksekusi di mode DEMO):
            </div>
            <code className="mt-1 block break-all font-mono text-[12px] text-[#0F1F3D]">
              {commandPreview}
            </code>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-[13px] font-semibold transition-colors whitespace-nowrap ${confirmStyle}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
