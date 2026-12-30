import { X } from 'lucide-react';
import { useEffect } from 'react';
import { SQUAD_SLOTS } from '../shared/types.ts';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02050B]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
    >
      <div className="animate-card-reveal flex max-h-[86vh] w-full max-w-2xl flex-col rounded-xl border border-slate-700/80 bg-[#0B1324] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <h2
            id="rules-modal-title"
            className="font-display text-2xl font-bold tracking-wide text-slate-50 uppercase"
          >
            Draft Rules & Slot Format
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close rules modal"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-300">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold tracking-[0.14em] text-sky-400 uppercase">
                Turn Order
              </h3>
              <p className="mt-1.5 text-slate-300">
                The first picker is chosen randomly when the host starts. Turns then repeat in a fixed cycle (A → B → C → A). No snake draft and no turn timer.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold tracking-[0.14em] text-sky-400 uppercase">
                Pass Rule
              </h3>
              <p className="mt-1.5 text-slate-300">
                Each manager receives 2 or 3 passes (chosen by host). Passing permanently removes the displayed player from the room pool and advances to the next manager.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold tracking-[0.14em] text-sky-400 uppercase">
                Free Slot Placement
              </h3>
              <p className="mt-1.5 text-slate-300">
                On your turn, place the presented player into any currently empty slot. The app never auto-assigns or locks you to a primary role. Confirmed picks are permanently locked.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold tracking-[0.14em] text-sky-400 uppercase">
                Blind Draft Scoring
              </h3>
              <p className="mt-1.5 text-slate-300">
                No points, ratings, or statistical rankings appear during the draft. Full slot-by-slot comparisons unlock only after the draft finishes.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <h3 className="mb-3 text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase">
              Exact 20 Squad Slots
            </h3>
            <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
              {SQUAD_SLOTS.map((slot, idx) => (
                <div
                  key={slot}
                  className="flex items-center gap-2.5 rounded-md border border-slate-800/80 bg-[#070C17] px-3 py-2 text-slate-200"
                >
                  <span className="font-mono-tabular w-5 text-slate-500">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{slot}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
