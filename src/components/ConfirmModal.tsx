import { AlertTriangle, X } from 'lucide-react';
import { useEffect } from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  detail?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger' | 'amber';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  detail,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const confirmClasses =
    tone === 'danger'
      ? 'bg-rose-600 text-white hover:bg-rose-500 border-rose-400/30'
      : tone === 'amber'
        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 border-amber-300/40'
        : 'bg-sky-500 text-slate-950 hover:bg-sky-400 border-sky-300/40';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02050B]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="animate-card-reveal w-full max-w-md rounded-xl border border-slate-700/80 bg-[#0B1324] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            {tone !== 'primary' && (
              <AlertTriangle
                className={`h-5 w-5 shrink-0 ${
                  tone === 'danger' ? 'text-rose-400' : 'text-amber-400'
                }`}
                aria-hidden="true"
              />
            )}
            <h2
              id="confirm-modal-title"
              className="font-display text-2xl font-bold tracking-wide text-slate-50 uppercase"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 px-5 py-5 text-sm leading-relaxed text-slate-300">
          <p>{description}</p>
          {detail && (
            <p className="rounded-lg border border-slate-700/70 bg-[#070D19] px-3.5 py-2.5 text-xs text-slate-300">
              {detail}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 px-5 py-4">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-lg border border-slate-700 bg-transparent px-4 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[42px] rounded-lg border px-5 text-sm font-semibold transition-colors ${confirmClasses}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
