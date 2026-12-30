import { Lock } from 'lucide-react';
import {
  SQUAD_SLOT_GROUPS,
  type ParticipantPublic,
  type SquadSlot,
} from '../shared/types.ts';

interface SquadBoardProps {
  participant: ParticipantPublic;
  isOwnSquad: boolean;
  canPick: boolean;
  selectedSlot: SquadSlot | null;
  onSelectSlot: (slot: SquadSlot) => void;
}

export function SquadBoard({
  participant,
  isOwnSquad,
  canPick,
  selectedSlot,
  onSelectSlot,
}: SquadBoardProps) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h3 className="font-display text-2xl font-bold tracking-wide text-slate-50 uppercase">
            {isOwnSquad ? 'Your 20-Slot Squad' : `${participant.name}’s Squad`}
          </h3>
          <p className="text-xs text-slate-400">
            {isOwnSquad
              ? canPick
                ? 'Choose any empty slot below to draft the current player.'
                : 'Filled slots stay permanently locked. Wait for your turn to draft.'
              : 'Live read-only view of opponent selections.'}
          </p>
        </div>
        <div className="font-mono-tabular text-sm font-semibold text-sky-300">
          {participant.picksCount} / 20 filled
        </div>
      </div>

      <div className="space-y-5">
        {SQUAD_SLOT_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-2 text-[11px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
              {group.label}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {group.slots.map((slot) => {
                const filled = participant.squad[slot];
                const isSelected = selectedSlot === slot;
                const interactive = isOwnSquad && canPick && !filled;

                if (filled) {
                  return (
                    <div
                      key={slot}
                      className="flex min-h-[58px] items-center justify-between gap-3 rounded-lg border border-slate-700/80 bg-[#0E172B] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium tracking-wide text-slate-400">
                          {slot}
                        </div>
                        <div className="truncate text-sm font-semibold text-slate-50">
                          {filled.name}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          {filled.country}
                        </div>
                      </div>
                      <Lock
                        className="h-3.5 w-3.5 shrink-0 text-sky-400/75"
                        aria-label="Locked slot"
                      />
                    </div>
                  );
                }

                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={!interactive}
                    onClick={() => onSelectSlot(slot)}
                    className={`flex min-h-[58px] items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/15 text-sky-100'
                        : interactive
                          ? 'border-slate-700/80 border-dashed bg-[#060B15] text-slate-200 hover:border-sky-400/70 hover:bg-sky-950/20'
                          : 'cursor-default border-slate-800/80 border-dashed bg-[#060B15]/60 text-slate-500'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold ${
                          isSelected
                            ? 'text-sky-200'
                            : interactive
                              ? 'text-slate-200'
                              : 'text-slate-400'
                        }`}
                      >
                        {slot}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {interactive ? 'Open — click to assign' : 'Empty'}
                      </div>
                    </div>
                    {interactive && (
                      <span className="shrink-0 text-[11px] font-semibold tracking-wide text-sky-400 uppercase">
                        Select
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
